# Drop-in job sources

The repository ships no job-board sources. Put a `<key>.py` source module here to add a job
board without rebuilding the images. This folder is mounted read-only at `/sources` into the
`scraper` container, which uses the fetch hooks, and into the `job-repository` container,
which uses the parse hooks. `*.py` files here are git-ignored, so your sources stay private.
The module contract is in `packages/jobsources/pica_jobsources/sources/__init__.py`. Import
helpers from `pica_jobsources` (`fetch`, `sources._helpers`).
