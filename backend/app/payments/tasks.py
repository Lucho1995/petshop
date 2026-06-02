import logging

logger = logging.getLogger(__name__)


def check_pending_payments():
    # TODO: Periodic task to check and update pending payment statuses
    logger.info("Checking pending payments...")


def process_refund(payment_id: str):
    # TODO: Process refund through payment provider
    logger.info(f"Processing refund for payment {payment_id}")
