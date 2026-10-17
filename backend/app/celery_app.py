from celery import Celery
from celery.signals import task_prerun, task_postrun

from app.config import BaseConfig

# Module-level Celery instance — created without Flask app to avoid circular imports.
# Flask app context is pushed via task_prerun so every task runs with full access to DB, mail, etc.
celery = Celery(
    "petshop",
    broker=BaseConfig.CELERY_BROKER_URL,
    backend=BaseConfig.CELERY_RESULT_BACKEND,
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="America/Argentina/Buenos_Aires",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)

celery.autodiscover_tasks([
    "app.notifications.tasks",
    "app.payments.tasks",
    "app.shipping.tasks",
    "app.orders.tasks",
    "app.emails.tasks",
    "app.events.tasks",
    "app.appointments.tasks",
])

# Periodic jobs, run by a single `celery beat` process
celery.conf.beat_schedule = {
    "appointment-reminders": {
        "task": "appointments.send_reminders",
        "schedule": 15 * 60,  # every 15 minutes
    },
}


def _get_or_create_app():
    """Lazy-create the Flask app so signals can use it without circular imports."""
    from app import create_app

    return create_app()


@task_prerun.connect
def _push_flask_context(task_id, task, args, kwargs, **extras):
    """Push a Flask app context before every task runs."""
    app = _get_or_create_app()
    task._flask_ctx = app.app_context()
    task._flask_ctx.push()


@task_postrun.connect
def _pop_flask_context(task_id, task, args, kwargs, retval, state, **extras):
    """Pop the Flask app context after the task finishes."""
    ctx = getattr(task, "_flask_ctx", None)
    if ctx is not None:
        ctx.pop()
        task._flask_ctx = None


def init_celery(app):
    """No-op for compatibility — app context is handled by signals."""
    pass
