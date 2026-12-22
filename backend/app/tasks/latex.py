"""Compile a finished ``.tex`` document into a PDF.

Only the CV generation (``app.tasks.cv.generate``) calls it, inside the RQ worker, on a
document filled in from one of the shipped themes. Nothing compiles a ``.tex`` a user uploads.
The compiler still runs locked down (no shell escape, no files outside its folders, a cap on
the size of what it writes), in case escaped content ever makes a document misbehave.
"""

from __future__ import annotations

import os
import resource
import shutil
import signal
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from app.config import get_settings

LOG_TAIL_CHARS = 4000


class LatexCompileError(RuntimeError):
    """Raised when the compiler is missing, times out or exits non-zero."""


def _log_tail(log_file: Path) -> str:
    if not log_file.is_file():
        return ""
    with log_file.open("rb") as f:
        return _tail(f)


def _tail(f) -> str:
    """The last ``LOG_TAIL_CHARS`` of an open binary file, without reading the rest."""
    f.seek(0, os.SEEK_END)
    f.seek(max(0, f.tell() - LOG_TAIL_CHARS * 4))
    return f.read().decode("utf-8", errors="replace")[-LOG_TAIL_CHARS:]


def _limit_file_size(max_bytes: int):
    """``preexec_fn`` capping every file the compiler writes at ``max_bytes`` (``SIGXFSZ``)."""

    def apply() -> None:
        resource.setrlimit(resource.RLIMIT_FSIZE, (max_bytes, max_bytes))

    return apply


def compile_latex(
    tex_path: str,
    *,
    out_dir: str | None = None,  # defaults to the source's directory
    passes: int | None = None,
    timeout: int | None = None,
    compiler: str | None = None,
) -> dict[str, Any]:
    """Compile ``tex_path`` and return where the PDF landed.

    Returns ``{"pdf": <abs path>, "log": <abs path>, "log_tail": str, "passes": int}``.
    Raises :class:`LatexCompileError` (with the log tail in the message) on failure so the CV
    generation can surface the reason.
    """
    settings = get_settings()
    passes = passes or settings.latex_passes
    timeout = timeout or settings.latex_timeout
    compiler = compiler or settings.latex_compiler

    source = Path(tex_path).resolve()
    if not source.is_file():
        raise LatexCompileError(f"source file not found: {source}")

    binary = shutil.which(compiler)
    if binary is None:
        raise LatexCompileError(f"{compiler!r} not found on PATH")

    out_path = Path(out_dir).resolve() if out_dir else source.parent
    out_path.mkdir(parents=True, exist_ok=True)
    jobname = source.stem
    log_file = out_path / f"{jobname}.log"
    pdf_file = out_path / f"{jobname}.pdf"

    cmd = [
        binary,
        "-interaction=nonstopmode",
        "-halt-on-error",
        "-no-shell-escape",
        f"-output-directory={out_path}",
        f"-jobname={jobname}",
        source.name,
    ]
    # Keep TeX from reading/writing outside the job folder (TeX Live "paranoid" mode).
    env = {**os.environ, "openin_any": "p", "openout_any": "p", "TEXMFOUTPUT": str(out_path)}

    max_bytes = settings.latex_max_output_bytes

    for i in range(1, passes + 1):
        # The console output goes to an unlinked temporary file, not a pipe: a document stuck
        # printing in a loop must not grow the worker's memory.
        with tempfile.TemporaryFile() as console:
            try:
                result = subprocess.run(
                    cmd,
                    cwd=source.parent,  # the .tex lives here; artefacts go to out_path
                    env=env,
                    stdin=subprocess.DEVNULL,
                    stdout=console,
                    stderr=subprocess.STDOUT,
                    timeout=timeout,
                    check=False,
                    preexec_fn=_limit_file_size(max_bytes),
                )
            except subprocess.TimeoutExpired as exc:
                raise LatexCompileError(
                    f"{compiler} pass {i}/{passes} timed out after {timeout}s\n{_log_tail(log_file)}"
                ) from exc

            if result.returncode == -signal.SIGXFSZ:
                raise LatexCompileError(f"{compiler} pass {i}/{passes} wrote a file over {max_bytes} bytes")
            if result.returncode != 0:
                tail = _log_tail(log_file) or _tail(console)
                raise LatexCompileError(f"{compiler} pass {i}/{passes} exited with code {result.returncode}\n{tail}")

    if not pdf_file.is_file():
        raise LatexCompileError(f"{compiler} finished but {pdf_file.name} was not produced")

    return {
        "pdf": str(pdf_file),
        "log": str(log_file),
        "log_tail": _log_tail(log_file),
        "passes": passes,
    }
