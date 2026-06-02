from celery import Celery

from app.config import BaseConfig


def make_celery(app=None):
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

    if app:
        celery.conf.update(app.config)

        class ContextTask(celery.Task):
            abstract = True

            def __call__(self, *args, **kwargs):
                with app.app_context():
                    return self.run(*args, **kwargs)

        celery.Task = ContextTask

    celery.autodiscover_tasks([
        "app.notifications.tasks",
        "app.payments.tasks",
        "app.shipping.tasks",
        "app.orders.tasks",
    ])

    return celery


celery = make_celery()
