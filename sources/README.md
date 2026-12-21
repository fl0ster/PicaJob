# Drop-in job sources

Pica ships no job boards. Put your own `<key>.py` source module here: start from
[`_example.py`](_example.py) (a file whose name starts with `_` is never loaded). No image
rebuild is needed. This folder is mounted read-only at `/sources` into the `scraper` container,
which uses the fetch hooks, and into the `job-repository` container, which uses the parse hooks.
A file with the same key as a built-in source replaces it. The module contract is in
`packages/jobsources/pica_jobsources/sources/__init__.py`. Import helpers from
`pica_jobsources` (`fetch`, `sources._helpers`).

Respect each board's terms of use and robots.txt, and keep the request rate low.
