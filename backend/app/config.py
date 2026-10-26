import os
import tempfile
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()


class BaseConfig:
    SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production")

    # Database
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL",
        "postgresql://petshop:petshop@localhost:5432/petshop",
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_size": 10,
        "pool_recycle": 300,
        "pool_pre_ping": True,
    }

    # JWT
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "jwt-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=30)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=30)
    # Tokens live in httpOnly cookies (unreadable from JS, so XSS can't steal
    # them). Mutating requests must echo the csrf_* cookie in X-CSRF-TOKEN.
    JWT_TOKEN_LOCATION = ["cookies"]
    JWT_COOKIE_SECURE = False
    JWT_COOKIE_SAMESITE = "Lax"
    JWT_COOKIE_CSRF_PROTECT = True
    JWT_SESSION_COOKIE = False  # persist cookies until the token expires
    JWT_ACCESS_COOKIE_PATH = "/api/"
    JWT_REFRESH_COOKIE_PATH = "/api/v1/auth/"

    # reCAPTCHA v3 (login/register). Empty secret disables the check outside production.
    RECAPTCHA_SECRET_KEY = os.getenv("RECAPTCHA_SECRET_KEY", "")
    RECAPTCHA_MIN_SCORE = float(os.getenv("RECAPTCHA_MIN_SCORE", "0.5"))

    # Redis / Cache
    REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CACHE_TYPE = "RedisCache"
    CACHE_REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CACHE_DEFAULT_TIMEOUT = 300

    # Celery
    CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
    CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/1")

    # Email
    # MAIL_BACKEND: "console" (logs only, dev) or "smtp" (real sending)
    MAIL_BACKEND = os.getenv("MAIL_BACKEND", "console")
    MAIL_SMTP_HOST = os.getenv("MAIL_SMTP_HOST", "")
    MAIL_SMTP_PORT = int(os.getenv("MAIL_SMTP_PORT", "587"))
    MAIL_SMTP_USER = os.getenv("MAIL_SMTP_USER", "")
    MAIL_SMTP_PASSWORD = os.getenv("MAIL_SMTP_PASSWORD", "")
    MAIL_USE_TLS = os.getenv("MAIL_USE_TLS", "true").lower() == "true"
    MAIL_DEFAULT_SENDER = os.getenv("MAIL_DEFAULT_SENDER", "PetShop <no-reply@petshop.com>")
    MAIL_FRONTEND_URL = os.getenv("MAIL_FRONTEND_URL", "http://localhost")

    # AWS
    AWS_REGION = os.getenv("AWS_REGION", "us-east-1")

    # AWS S3
    AWS_S3_BUCKET = os.getenv("AWS_S3_BUCKET", "petshop-images")

    # Private files (pet photos, medical documents): never publicly readable.
    # "local" keeps them on disk (dev); production uses a private S3 bucket.
    PRIVATE_STORAGE_BACKEND = os.getenv("PRIVATE_STORAGE_BACKEND", "local")
    PRIVATE_STORAGE_DIR = os.getenv("PRIVATE_STORAGE_DIR", "")  # default: <instance>/private_uploads
    AWS_S3_PRIVATE_BUCKET = os.getenv("AWS_S3_PRIVATE_BUCKET", "")

    # AWS SNS (event bus)
    AWS_SNS_TOPIC_ARN = os.getenv("AWS_SNS_TOPIC_ARN", "")

    # AWS Secrets Manager (set in production to auto-load secrets)
    AWS_SECRETS_NAME = os.getenv("AWS_SECRETS_NAME", "")

    # Stripe
    STRIPE_SECRET_KEY = os.getenv("STRIPE_SECRET_KEY", "")
    STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET", "")
    STRIPE_PUBLISHABLE_KEY = os.getenv("STRIPE_PUBLISHABLE_KEY", "")

    # Key that encrypts third-party credentials (carrier and payment gateway accounts).
    # Generate with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    CREDENTIALS_ENCRYPTION_KEY = os.getenv("CREDENTIALS_ENCRYPTION_KEY", "")

    # Shipping quotes
    # "store": each store ships its items with its own methods; "warehouse": all from a central warehouse
    SHIPPING_FULFILLMENT_MODE = os.getenv("SHIPPING_FULFILLMENT_MODE", "store")
    SHIPPING_WAREHOUSE_NAME = os.getenv("SHIPPING_WAREHOUSE_NAME", "PetShop")
    SHIPPING_WAREHOUSE_POSTAL_CODE = os.getenv("SHIPPING_WAREHOUSE_POSTAL_CODE", "")
    SHIPPING_WAREHOUSE_PROVINCE = os.getenv("SHIPPING_WAREHOUSE_PROVINCE", "")
    SHIPPING_QUOTE_TTL_MINUTES = int(os.getenv("SHIPPING_QUOTE_TTL_MINUTES", "30"))
    SHIPPING_QUOTE_CACHE_SECONDS = int(os.getenv("SHIPPING_QUOTE_CACHE_SECONDS", "1800"))
    SHIPPING_DEFAULT_WEIGHT_KG = float(os.getenv("SHIPPING_DEFAULT_WEIGHT_KG", "1"))
    SHIPPING_DEFAULT_DIMENSIONS_CM = (30, 20, 15)  # when a product has no package size
    SHIPPING_MAX_PACKAGES = 10  # more units than this are quoted as one consolidated box

    # Rate Limiting
    RATELIMIT_STORAGE_URI = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    RATELIMIT_DEFAULT = "200/hour"

    # CORS
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    CORS_SUPPORTS_CREDENTIALS = True  # needed for auth cookies on cross-origin calls

    # Pagination
    DEFAULT_PAGE_SIZE = 20
    MAX_PAGE_SIZE = 100

    # Vet appointments. Schedules are defined in the clinic's local time.
    CLINIC_TIMEZONE = os.getenv("CLINIC_TIMEZONE", "America/Argentina/Buenos_Aires")
    APPOINTMENT_BOOKING_WINDOW_DAYS = int(os.getenv("APPOINTMENT_BOOKING_WINDOW_DAYS", "60"))
    APPOINTMENT_MIN_LEAD_MINUTES = int(os.getenv("APPOINTMENT_MIN_LEAD_MINUTES", "120"))
    APPOINTMENT_CANCEL_MIN_HOURS = int(os.getenv("APPOINTMENT_CANCEL_MIN_HOURS", "4"))
    APPOINTMENT_MAX_ACTIVE_PER_USER = int(os.getenv("APPOINTMENT_MAX_ACTIVE_PER_USER", "3"))

    # Reject request bodies larger than this (uploads are capped at 5MB)
    MAX_CONTENT_LENGTH = 6 * 1024 * 1024

    # Cookies (auth uses bearer tokens, but anything that sets a cookie stays locked down)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = False


class DevelopmentConfig(BaseConfig):
    DEBUG = True
    SQLALCHEMY_ECHO = True


class TestingConfig(BaseConfig):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "TEST_DATABASE_URL",
        "postgresql://petshop:petshop@localhost:5432/petshop_test",
    )
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=5)
    CACHE_TYPE = "SimpleCache"
    RATELIMIT_ENABLED = False
    PRIVATE_STORAGE_BACKEND = "local"
    PRIVATE_STORAGE_DIR = os.path.join(tempfile.gettempdir(), "petshop-test-private")


class ProductionConfig(BaseConfig):
    DEBUG = False
    SQLALCHEMY_ECHO = False
    # Global per-IP ceiling. A SPA page triggers several API calls and many shoppers
    # share an IP (offices, mobile carriers), so keep it generous: abuse-prone
    # endpoints (login, register, coupons) carry their own stricter limits.
    RATELIMIT_DEFAULT = os.getenv("RATELIMIT_DEFAULT", "3000/hour;300/minute")
    SESSION_COOKIE_SECURE = True
    JWT_COOKIE_SECURE = True
    PRIVATE_STORAGE_BACKEND = os.getenv("PRIVATE_STORAGE_BACKEND", "s3")
    PREFERRED_URL_SCHEME = "https"


# Placeholder values that must never reach production
INSECURE_SECRET_DEFAULTS = {"change-me-in-production", "jwt-change-me", ""}


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
