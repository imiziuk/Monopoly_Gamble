#!/bin/bash
# ==============================================================================
#  docker_run_server.sh : what the container runs (Dockerfile ENTRYPOINT)
# ------------------------------------------------------------------------------
#  1. A secret key: DJANGO_SECRET_KEY from Cloud Run if set, else a random one
#     for this container (logins end when the container restarts; the sqlite
#     database is new then anyway).
#  2. migrate: makes the sqlite tables in the fresh container.
#  3. gunicorn with ONE uvicorn worker runs gamblestreet.asgi (pages +
#     WebSockets). One worker is required: the WebSocket groups (in-memory
#     channel layer) live inside that one process.
#  4. nginx in the foreground on port 80 (keeps the container running).
# ==============================================================================
set -e

if [ -z "$DJANGO_SECRET_KEY" ]; then
  export DJANGO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(50))')"
fi

python manage.py migrate --noinput

gunicorn gamblestreet.asgi:application \
    -k uvicorn_worker.UvicornWorker \
    --bind 127.0.0.1:8000 \
    --workers 1 \
    --timeout 0 \
    --access-logfile - \
    --error-logfile - &

exec nginx -g "daemon off;"
