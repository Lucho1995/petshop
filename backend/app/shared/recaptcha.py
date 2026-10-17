import json
import logging
import urllib.parse
import urllib.request

from flask import current_app, request

from app.shared.errors import AppError

logger = logging.getLogger(__name__)

VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify"


def verify_recaptcha(token, action: str) -> None:
    """Verify a reCAPTCHA v3 token for the given action or raise AppError.

    Skipped when RECAPTCHA_SECRET_KEY is empty (dev/tests); production
    refuses to start without it.
    """
    secret = current_app.config.get("RECAPTCHA_SECRET_KEY")
    if not secret:
        return

    if not token or not isinstance(token, str):
        raise AppError("reCAPTCHA verification failed")

    body = urllib.parse.urlencode({
        "secret": secret,
        "response": token,
        "remoteip": request.remote_addr or "",
    }).encode()
    try:
        with urllib.request.urlopen(VERIFY_URL, data=body, timeout=5) as resp:
            result = json.load(resp)
    except Exception:
        logger.exception("reCAPTCHA: verification request failed")
        raise AppError("Could not verify reCAPTCHA, try again", status_code=503)

    score = result.get("score", 0)
    if (
        not result.get("success")
        or result.get("action") != action
        or score < current_app.config.get("RECAPTCHA_MIN_SCORE", 0.5)
    ):
        logger.info("reCAPTCHA rejected: action=%s score=%s errors=%s",
                    result.get("action"), score, result.get("error-codes"))
        raise AppError("reCAPTCHA verification failed")
