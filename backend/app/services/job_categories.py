"""Opt-in role categories of the job feed (``job_category_settings``, one row per tenant).

The job repository (``app.services.job_repository``) files every posting under one category
of its own list (``GET /v1/categories``: key and label). That list is the catalogue the
candidate picks from on the Jobs page, so it follows the repository chosen there; the last
one seen is kept (``catalogue``, with the URL it came from) for when the repository cannot
be reached. Only postings of the selected categories are ingested (``app.tasks.ingest``).
Until the candidate picks, or after they skip, nothing is.

Each category gets a fit score: one Jev decision (``llm_calls.JOB_CATEGORY_FIT``) with a
yes/no question per category, judged on the work history, the LLM-written candidate profile
and the job-matching preferences (career-growth reach, work modes, country). Scores are
cached against a hash of all of it and of the catalogue, and computed again only once one of
them changes. With no work history there are no scores.
"""

from __future__ import annotations

import hashlib
import json
import logging
import re
from dataclasses import dataclass
from typing import Any

from pica_jobparse.text.role_category import OTHER
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import llm_calls
from app.models import CandidateDetails, JobCategorySettings
from app.services.candidate_profile import latest_profile, scoring_entries, work_history_id, work_history_payload
from app.services.openrouter import OpenRouterError, OpenRouterService
from app.services.score_explanation import GROWTH_REACH_STANDARDS

log = logging.getLogger(__name__)

DEFAULT_GROWTH_REACH = 2
"""``CandidateDetails.growth_reach`` when nothing was saved (as in ``app.tasks.evaluate``)."""


@dataclass(frozen=True)
class CatalogueEntry:
    key: str
    label: str


def get_category_settings(session: Session) -> JobCategorySettings:
    """The settings row, created (nothing chosen, no scores) on first use."""
    row = session.scalar(select(JobCategorySettings))
    if row is None:
        row = JobCategorySettings()
        session.add(row)
        session.commit()
    return row


def remember_catalogue(session: Session, origin: str, catalogue: list[CatalogueEntry]) -> None:
    """Keep ``catalogue`` as the categories ``origin`` offers (committed when it changed)."""
    row = get_category_settings(session)
    entries = [{"key": c.key, "label": c.label} for c in catalogue]
    if row.catalogue != entries or row.catalogue_origin != origin:
        row.catalogue, row.catalogue_origin = entries, origin
        session.commit()


def cached_catalogue(session: Session, origin: str) -> list[CatalogueEntry] | None:
    """The categories ``origin`` offered when it was last reached; ``None`` when unknown."""
    row = session.scalar(select(JobCategorySettings))
    if row is None or row.catalogue is None or row.catalogue_origin != origin:
        return None
    return [CatalogueEntry(key=str(e["key"]), label=str(e["label"])) for e in row.catalogue]


def selected_categories(session: Session) -> list[str]:
    """The categories to ingest, as saved; empty when none were chosen (or skipped)."""
    row = session.scalar(select(JobCategorySettings))
    return list(row.selected or ()) if row is not None else []


def shown_selection(stored: list[str] | None, offered: list[str] | None) -> list[str] | None:
    """The saved selection as the Jobs page sees it: limited to the categories the repository
    offers (``offered``; ``None`` = unknown, then as saved). A selection none of whose
    categories are offered (the repository changed) reads as never chosen, so it is asked again."""
    if stored is None or offered is None:
        return stored
    kept = [key for key in offered if key in set(stored)]
    return None if stored and not kept else kept


def save_selection(
    session: Session, selected: list[str], offered: list[str] | None = None
) -> tuple[JobCategorySettings, list[str]]:
    """Store ``selected``: limited to and in the order of ``offered`` when the repository's
    categories are known, else as given (duplicates dropped). Returns the row and the
    categories that were not selected before (they need a sync to be backfilled). Committed."""
    row = get_category_settings(session)
    before = set(row.selected or ())
    wanted = list(dict.fromkeys(selected))
    chosen = [key for key in offered if key in set(wanted)] if offered is not None else wanted
    row.selected = chosen
    session.commit()
    return row, [key for key in chosen if key not in before]


def matching_preferences(session: Session) -> dict[str, Any]:
    """The job-matching settings of the Jobs page (``CandidateDetails``), as the scores see them."""
    details = session.scalar(select(CandidateDetails))
    reach = details.growth_reach if details is not None and details.growth_reach is not None else DEFAULT_GROWTH_REACH
    reach = max(0, min(4, reach))
    return {
        "career_growth": GROWTH_REACH_STANDARDS[reach],
        "work_modes": sorted(details.work_modes) if details is not None and details.work_modes else None,
        "country": (details.country.strip() or None) if details is not None else None,
    }


def _question(entry: CatalogueEntry) -> dict[str, Any]:
    if entry.key == OTHER:
        field = "a field none of the usual office, tech and creative categories cover (e.g. logistics, healthcare, trades)"
    else:
        field = f"the field '{entry.label}'"
    return {
        "type": "noul",
        "instructions": (
            f"Would jobs in {field} be relevant for this candidate? Judge from the kinds of work in the "
            "candidate's work history and profile: the roles they held, their responsibilities, skills, "
            "education and certificates. A field the candidate works in, or one their experience transfers to "
            "directly, is relevant; a field unrelated to everything in their history is not. Weigh the "
            "candidate's preferences: `career_growth` says how far from their current experience they want "
            "to look (open to reskilling makes adjacent fields they could grow into relevant; matching "
            "current skills exactly keeps only their own field), and a field whose jobs rarely fit the "
            "accepted `work_modes` is less relevant."
        ),
        "criteria": {
            "true": "The candidate's experience is in this field or transfers to it as far as their preferences "
            "allow; such jobs are worth showing.",
            "false": "Nothing in the candidate's history and preferences points to this field; such jobs would be "
            "noise for them.",
        },
    }


_PLAIN_KEY = re.compile(r"[a-z0-9_]{1,64}")


def question_names(catalogue: list[CatalogueEntry]) -> dict[str, str]:
    """The Jev question name of each category key: the key itself when it is a plain
    ``snake_case`` word (as this project's repositories use), else ``category_<n>``, so a key
    from another repository (spaces, slashes, any length) cannot break the decision call."""
    taken = {e.key for e in catalogue if _PLAIN_KEY.fullmatch(e.key)}
    names: dict[str, str] = {}
    for i, entry in enumerate(catalogue):
        if entry.key in taken:
            names[entry.key] = entry.key
        else:
            name = f"category_{i}"
            while name in taken:
                name += "_"
            taken.add(name)
            names[entry.key] = name
    return names


def questions(catalogue: list[CatalogueEntry]) -> dict[str, dict[str, Any]]:
    """One ``noul`` question per category, named as ``question_names`` says."""
    names = question_names(catalogue)
    return {names[entry.key]: _question(entry) for entry in catalogue}


def scores_key(history_id: str, preferences: dict[str, Any], catalogue: list[CatalogueEntry]) -> str:
    """What the scores depend on, as one hash."""
    blob = json.dumps(
        {"history": history_id, "preferences": preferences, "categories": [[c.key, c.label] for c in catalogue]},
        sort_keys=True,
        ensure_ascii=False,
    )
    return hashlib.sha256(blob.encode()).hexdigest()


@dataclass
class CategoryScores:
    scores: dict[str, float] | None
    """Probability per category key; ``None`` with no work history or when scoring failed."""
    has_work_history: bool
    error: str | None = None


def category_scores(session: Session, service: OpenRouterService | None, catalogue: list[CatalogueEntry]) -> CategoryScores:
    """The fit scores of ``catalogue`` for the current work history and preferences: the
    cached ones when nothing changed, else a new Jev decision (stored). ``service=None`` only
    reads the cache. A failed call is logged and reported as ``error``; the cache is left as it was."""
    payload = work_history_payload(scoring_entries(session))
    history = work_history_id(payload)
    if history is None:
        return CategoryScores(scores=None, has_work_history=False)
    if not catalogue:
        return CategoryScores(scores=None, has_work_history=True)
    preferences = matching_preferences(session)
    key = scores_key(history, preferences, catalogue)
    row = get_category_settings(session)
    if row.scores_key == key and row.scores:
        return CategoryScores(scores=dict(row.scores), has_work_history=True)
    if service is None:
        return CategoryScores(scores=None, has_work_history=True)

    state: dict[str, Any] = {"work_history": payload, "preferences": preferences}
    profile = latest_profile(session)
    if profile is not None and profile.work_history_id == history and profile.content:
        state["candidate_profile"] = profile.content
    try:
        decision = service.decide(state=state, questions=questions(catalogue), call=llm_calls.JOB_CATEGORY_FIT)
        names = question_names(catalogue)
        scores = {entry.key: round(decision.noul(names[entry.key]), 4) for entry in catalogue}
    except OpenRouterError as exc:
        log.warning("Scoring the job categories failed: %s", exc)
        return CategoryScores(scores=None, has_work_history=True, error=str(exc) or type(exc).__name__)
    row.scores, row.scores_key = scores, key
    session.commit()
    return CategoryScores(scores=scores, has_work_history=True)
