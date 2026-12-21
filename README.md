<p align="center">
  <img src="docs/readme/magpie.webp" alt="The Pica magpie, flying with a gold coin marked JOB" width="200">
</p>

<h1 align="center">Pica</h1>

<p align="center"><strong>Your job search organised. Fully Yours.</strong></p>

<p align="center">
  A private home for your career. Score every listing against your goals, tailor a CV to each role
  from your real history, and track every application to an offer.<br>
  Open source, and it runs on your own computer or a Raspberry Pi.
</p>

---

Most job trackers only exist while you are applying. Pica keeps your whole career: every
position, achievement and note, long after the search ends. When you look for work again, it
finds listings that fit you, writes a CV for each one, gets you ready for the interviews and
tracks every application to an offer.
All of it lives in one database file on your own disk.

## What it does

### Start with the CV you already have

Drop in your CV and Pica reads it into a timeline of your positions, education and certificates.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/import-light.webp">
  <img src="docs/readme/import.webp" alt="A CV is dropped on an empty My Career page and read into a timeline of positions, education and a certificate." width="800">
</picture>

### Find the right jobs for you

Pica scrapes the job boards you add. New listings arrive scored against your history and goals, each
score with its reasons. Swipe to keep or pass.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/jobs-light.webp">
  <img src="docs/readme/jobs.webp" alt="New listings are scored one by one, then land in the jobs inbox, where a score's reasons are shown and listings are swiped through." width="800">
</picture>

### Apply with a custom-made CV

Each application gets a CV written for that listing from your full history. Each position's
tailored text sits beside the work history it came from. Trim or drop roles, rewrite the
headline and regenerate. The CV is compiled to PDF with LaTeX.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/cv-light.webp">
  <img src="docs/readme/cv.webp" alt="An application's CV: tailored text beside the work history it came from, a role trimmed and another dropped, then the headline rewritten and the CV regenerated." width="800">
</picture>

### Track every application right to an offer

Add interview rounds, move the application to Offer, then weigh it against your other offers
with an AI recommendation for each.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/tracking-light.webp">
  <img src="docs/readme/tracking.webp" alt="An interview round is added and marked as held, the application moves to Offer, and the Offers page weighs it against another offer, with a career-growth recommendation for each." width="800">
</picture>

### Prepare for what they'll ask

Open an interview round to find its likely questions, with answers drawn from your own CV and
journal. Press the interviewer to quiz yourself, one answer at a time.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/prepare-light.webp">
  <img src="docs/readme/prepare.webp" alt="An interview round's Prepare view opens on its likely questions with answers, then those about the CV. Pressing the interviewer hides the answers, and two questions are opened one at a time." width="800">
</picture>

### Grow your career records

Once you land the job, log what you did in a line, right from the dashboard. Pica files it on
the position and works it into that month's summary, ready for the next search.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/journal-light.webp">
  <img src="docs/readme/journal.webp" alt="Two suggested prompts and a typed line are logged as a journal note from the dashboard, then shown in that month's summary and among the position's notes." width="800">
</picture>

### Everything you need to manage your career

- **See where every application stands.** What is waiting on a reply, who is interviewing you and how far each one got, in one picture on your dashboard.
- **Rehearse before the real thing.** Edit an interview round's likely questions, add your own, then hide the answers and quiz yourself.
- **One career, six CV looks.** Every CV is written for its listing, then printed to PDF in the theme you pick.
- **A second opinion on every offer.** Pica weighs it against your career so far: a score out of 10, a recommendation and the reasons behind it. Pay is compared on one monthly scale.
- **Only the roles you want.** Pick job categories, each rated by how well it fits your history. Nothing else is pulled in.
- **Rejections file themselves.** Connect Gmail if you like, through a script in your own Google account, and a rejection email marks its application for you.
- **Companies you remember.** Tag them, keep notes, and filter out the ones you are done with.
- **Any job, by its link.** Paste a listing's link from any site and Pica reads it in.
- **AI costs in plain sight.** Every AI call is logged with the model it used and what it cost, under a monthly limit you set.
- **Your own AI models.** Pick the model for each AI task, or use any OpenAI-compatible server, including one on your own machine.
- **Take it with you.** Export everything to plain JSON files whenever you like.

## Install

### What you need

- **A computer with [Docker](https://docs.docker.com/get-started/get-docker/).** Linux, macOS or
  Windows. A Raspberry Pi 2 is enough: there are images for amd64, arm64 and armv7.
- **AI models of your choice**, for the AI parts. Either an
  [OpenRouter key](https://openrouter.ai/keys) (OpenRouter charges for what you use, and Pica
  shows every cost on its Cost settings page), or [your own LLMs](#choose-your-ai-models)
  without a key.

In the steps below, leave `OPENROUTER_API_KEY=` empty if you use your own LLMs, and connect them
once Pica is running.

### Linux and Raspberry Pi

```sh
mkdir pica && cd pica
curl -fsSL -o docker-compose.yml https://raw.githubusercontent.com/fl0ster/PicaJob/main/docker-compose.yml
curl -fsSL -o .env https://raw.githubusercontent.com/fl0ster/PicaJob/main/.env.example
nano .env               # paste your key after OPENROUTER_API_KEY=, save with Ctrl+O, close with Ctrl+X
docker compose up -d
```

### macOS

```sh
mkdir pica && cd pica
curl -fsSL -o docker-compose.yml https://raw.githubusercontent.com/fl0ster/PicaJob/main/docker-compose.yml
curl -fsSL -o .env https://raw.githubusercontent.com/fl0ster/PicaJob/main/.env.example
open -e .env            # paste your key after OPENROUTER_API_KEY= and save
docker compose up -d
```

### Windows (PowerShell)

Type `curl.exe` in full: plain `curl` means something else in PowerShell.

```powershell
mkdir pica; cd pica
curl.exe -fsSL -o docker-compose.yml https://raw.githubusercontent.com/fl0ster/PicaJob/main/docker-compose.yml
curl.exe -fsSL -o .env https://raw.githubusercontent.com/fl0ster/PicaJob/main/.env.example
notepad .env            # paste your key after OPENROUTER_API_KEY= and save
docker compose up -d
```

### Create your account right away

Open `http://localhost:8000`, or `http://<pi-address>:8000` from another computer. The first
start takes a few minutes while the images download.

**Create your account on that first visit.** Anyone on your network can reach Pica, and until
the account exists, the first visitor gets to make it. After that it is the only account. A
setup wizard then walks you through your CV and details.

Forgot the password? This prints a new one and signs out every browser:

```sh
docker compose exec pica python -m app.services.auth reset-password <username>
```

## Update

When a new release is out, a **New version** ribbon appears on the dashboard card in the menu.
Then, in the folder with `docker-compose.yml`:

```sh
docker compose pull      # download the new images
docker compose up -d     # restart on them: your data is kept, upgrades run on start
docker image prune -f    # optional: free the space of the old images
```

The server asks GitHub for the latest release every few hours. To stop that, set
`UPDATE_CHECK=false` in `.env`.

To update automatically, run [Watchtower](https://containrrr.dev/watchtower/) next to Pica:

```sh
docker run -d --name watchtower -v /var/run/docker.sock:/var/run/docker.sock \
  containrrr/watchtower pica pica-worker pica-scheduler
```

To stay on one version, set `IMAGE=` in `.env`:

- `ghcr.io/fl0ster/picajob:latest` (the default) follows every release.
- `ghcr.io/fl0ster/picajob:1.2` gets only the patch releases of 1.2.
- `ghcr.io/fl0ster/picajob:1.2.3` stays on that release.
- `ghcr.io/fl0ster/picajob:main` follows every change, released or not.

## Your data

Everything about you is in one SQLite file on the `careervaulthq-data` Docker volume. Back it
up, move it, or keep it off the internet. **Settings → Import & Export** saves all of it as JSON.

Only public job postings come in from outside. Nothing about you leaves your machine except the
AI calls to the model provider you chose. By default, calls through OpenRouter only go to providers
that store nothing you send and never train on it. Pica never applies or writes to anyone for you.

## How it works

`docker compose up -d` starts a few small containers:

- **pica**: the app you open on port 8000.
- **worker** and **scheduler**: run the background work, such as scoring jobs, writing CVs and checking Gmail.
- **scraper**: visits the job boards you add ("Add a job board" below) on a schedule. Its
  settings page is at `http://<pi-address>:8100`.
- **job repository**: reads the pages the scraper fetched and hands the listings to the app.
  Pica only pulls from it once you choose it: on the Jobs page, enter
  `http://job-repository:8100`, check the connection and save (or set `JOB_REPOSITORY_URL` in
  `.env` to make it the default).
- **redis**: the queue between them.

## Optional extras

### Add a job board

Pica comes with no job boards: you bring your own. Copy
[`sources/_example.py`](sources/_example.py) to `<key>.py` in the `sources` folder next to
`docker-compose.yml` and fill it in for the board you want. It appears on the scraper's
settings page (`http://<pi-address>:8100`), where you turn sources on or off, set how often
each runs, or run one now. Its postings reach the Jobs page with the next
sync. The module contract is in
[`packages/jobsources/pica_jobsources/sources/__init__.py`](packages/jobsources/pica_jobsources/sources/__init__.py).

Set `SCRAPER_ADMIN_TOKEN` in `.env` to put a password on that page.

### Choose your AI models

Every AI task has a default OpenRouter model. The models file changes them, or sends them to your
own OpenAI-compatible server (Ollama, LM Studio, vLLM and others). Get a copy, in the folder with
`docker-compose.yml`:

```sh
docker compose cp pica:/app/llm_models.example.toml llm_models.toml
```

Edit `llm_models.toml` (it explains every setting), then put it in place:

```sh
docker compose cp llm_models.toml pica:/data/llm_models.toml
docker compose restart pica worker
```

**To use your own LLMs, with no OpenRouter key:**

1. In `llm_models.toml`, uncomment the provider and fill in your server's address and model:

   ```toml
   [providers.local]
     base_url = "http://192.168.1.20:11434/v1"
     default_model = "qwen3:14b"
   ```

   Pica runs in containers, so `localhost` will not reach a server on the same computer. Use the
   computer's network address, or `host.docker.internal` with Docker Desktop. The server must
   accept connections from the network (for Ollama, set `OLLAMA_HOST=0.0.0.0`).
2. Put it in place: `docker compose cp llm_models.toml pica:/data/llm_models.toml`.
3. In `.env`, set the default provider to the name you gave it. If the server needs an API key,
   also set `LOCAL_LLM_API_KEY` and uncomment `api_key_env` in the models file.

   ```sh
   LLM_DEFAULT_PROVIDER=local
   ```
4. Run `docker compose up -d` to apply it.

If you installed Pica before these settings existed, download `docker-compose.yml` again first.

### Run the job repository somewhere else

The scraper and the job repository can also run on another server, for example so that one
feed serves several machines. Enter its address (and read token, if it has one) on the Jobs
page; the job categories you can pick then come from that repository. See [`job-repository/README.md`](job-repository/README.md) and
[`scraper/README.md`](scraper/README.md).

To run Pica on its own, without the scraper and the job repository, use
[`docker-compose.app.yml`](docker-compose.app.yml) instead of `docker-compose.yml`:

```bash
curl -fsSL -o docker-compose.app.yml https://raw.githubusercontent.com/fl0ster/PicaJob/main/docker-compose.app.yml
docker compose -f docker-compose.app.yml up -d --remove-orphans
```

It uses the same data volumes, so your data is kept when you switch. `--remove-orphans` stops
the scraper and job repository containers left over from `docker-compose.yml`. Add
`-f docker-compose.app.yml` to the other commands too (`pull`, `exec`, `restart`).

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for running Pica from source and how releases work.

## Licence

The code is free software under the [GNU Affero General Public License v3.0 or later](LICENSE).
If you host a modified version for other people, you must offer them its source.

The Pica name, the magpie and the brand art are not under the AGPL: they are © Filip Loster,
all rights reserved. You may run Pica and self-host a modified copy for yourself with the brand in
place. A fork you publish or host for others needs its own name and art. See [`BRAND.md`](BRAND.md).
