import logging

logger = logging.getLogger(__name__)


def cancel_expired_orders():
    # TODO: Periodic task to cancel orders that remain unpaid for too long
    logger.info("Checking for expired orders...")
