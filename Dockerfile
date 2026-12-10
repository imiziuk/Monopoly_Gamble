# ==============================================================================
#  Dockerfile : one container = nginx (port 80) in front of gunicorn (ASGI)
# ------------------------------------------------------------------------------
#  Build:  docker build -t gamble-street .
#  Run:    docker run -p 80:80 gamble-street        then open http://localhost/
#  nginx serves /static/ from the image and forwards pages and /ws/ (WebSockets)
#  to gunicorn on 127.0.0.1:8000 (see nginx.conf and docker_run_server.sh).
#  The sqlite database lives inside the container: it starts empty on every
#  deploy/restart (Minimal Deployment).
# ==============================================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_DEBUG=0

RUN apt-get update && apt-get install -y --no-install-recommends nginx && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . /app
COPY nginx.conf /etc/nginx/nginx.conf

# Static files are copied into the image once; nginx serves them.
RUN DJANGO_SECRET_KEY=build-only python manage.py collectstatic --noinput

RUN chmod +x /app/docker_run_server.sh
EXPOSE 80
ENTRYPOINT ["/app/docker_run_server.sh"]
