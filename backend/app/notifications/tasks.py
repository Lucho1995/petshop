import logging

logger = logging.getLogger(__name__)


def send_email_notification(user_id: str, subject: str, body: str):
    # TODO: Integrate with email provider (SendGrid, SES, etc.)
    logger.info(f"Sending email to user {user_id}: {subject}")


def send_push_notification(user_id: str, title: str, message: str):
    # TODO: Integrate with push notification service
    logger.info(f"Sending push to user {user_id}: {title}")
