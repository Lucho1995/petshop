FROM python:3.12-slim AS base

WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libpq-dev && \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# --- API ---
FROM base AS api
EXPOSE 5000
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "4", "--threads", "2", "wsgi:app"]

# --- Celery Worker ---
FROM base AS worker
CMD ["celery", "-A", "app.celery_app:celery", "worker", "--loglevel=info", "--concurrency=4"]

# --- Celery Beat ---
FROM base AS beat
CMD ["celery", "-A", "app.celery_app:celery", "beat", "--loglevel=info"]
