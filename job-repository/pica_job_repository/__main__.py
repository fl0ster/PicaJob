"""``python -m pica_job_repository``: serve the API with uvicorn.
``python -m pica_job_repository worker``: run a parse worker (``JOB_REPOSITORY_WORKER=external``)."""

import logging
import os
import signal
import sys
import threading

import uvicorn


def serve() -> None:
    uvicorn.run(
        "pica_job_repository.api:app",
        host=os.environ.get("HOST", "0.0.0.0"),
        port=int(os.environ.get("PORT", "8100")),
        workers=1,  # one SQLite writer is enough, and simpler
    )


def work() -> None:
    from pica_job_repository.db import session_factory
    from pica_job_repository.worker import run_worker

    stop = threading.Event()
    for signum in (signal.SIGTERM, signal.SIGINT):
        signal.signal(signum, lambda *_: stop.set())
    logging.getLogger(__name__).info("Parse worker started")
    run_worker(session_factory(), stop, interval=1.0)


def main() -> None:
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"), format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    command = sys.argv[1] if len(sys.argv) > 1 else "serve"
    if command == "worker":
        work()
    elif command == "serve":
        serve()
    else:
        sys.exit(f"unknown command {command!r}: serve (default) or worker")


if __name__ == "__main__":
    main()
