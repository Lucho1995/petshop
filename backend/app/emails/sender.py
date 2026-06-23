"""Email transport + rendering layer.

Renders Jinja2 templates and delivers messages through the configured backend:
  - ``console``: logs the rendered email (default, for dev/testing)
  - ``smtp``: sends through an SMTP server (SES, SendGrid, Gmail, etc.)

This module is transport-only. Queuing/retries live in ``tasks.py``.
"""
import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path

from flask import current_app
from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.emails.registry import get_email_type

logger = logging.getLogger(__name__)

_TEMPLATES_DIR = Path(__file__).parent / "templates"

_jinja_env = Environment(
    loader=FileSystemLoader(str(_TEMPLATES_DIR)),
    autoescape=select_autoescape(["html", "xml"]),
)


def render_email(email_key: str, context: dict) -> tuple[str, str]:
    """Render an email's subject and HTML body for the given type."""
    email_type = get_email_type(email_key)
    ctx = {
        "frontend_url": current_app.config.get("MAIL_FRONTEND_URL", ""),
        **(context or {}),
    }
    subject = _jinja_env.from_string(email_type.subject).render(**ctx)
    html = _jinja_env.get_template(email_type.template).render(**ctx)
    return subject, html


def send_email(to: str | list[str], email_key: str, context: dict) -> None:
    """Render and deliver an email through the configured backend."""
    recipients = [to] if isinstance(to, str) else list(to)
    subject, html = render_email(email_key, context)
    sender = current_app.config["MAIL_DEFAULT_SENDER"]
    backend = current_app.config.get("MAIL_BACKEND", "console")

    if backend == "smtp":
        _send_smtp(sender, recipients, subject, html)
    else:
        _send_console(sender, recipients, subject, html)


def _build_message(sender: str, recipients: list[str], subject: str, html: str) -> MIMEMultipart:
    message = MIMEMultipart("alternative")
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = ", ".join(recipients)
    message.attach(MIMEText(html, "html", "utf-8"))
    return message


def _send_smtp(sender: str, recipients: list[str], subject: str, html: str) -> None:
    cfg = current_app.config
    message = _build_message(sender, recipients, subject, html)

    with smtplib.SMTP(cfg["MAIL_SMTP_HOST"], cfg["MAIL_SMTP_PORT"]) as server:
        if cfg.get("MAIL_USE_TLS", True):
            server.starttls()
        if cfg.get("MAIL_SMTP_USER"):
            server.login(cfg["MAIL_SMTP_USER"], cfg["MAIL_SMTP_PASSWORD"])
        server.sendmail(sender, recipients, message.as_string())

    logger.info("Email '%s' sent to %s", subject, recipients)


def _send_console(sender: str, recipients: list[str], subject: str, html: str) -> None:
    logger.info(
        "[CONSOLE EMAIL]\nFrom: %s\nTo: %s\nSubject: %s\n%s",
        sender, recipients, subject, html,
    )
