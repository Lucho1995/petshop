from flask import Flask
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import config_by_name, INSECURE_SECRET_DEFAULTS
from app.extensions import (
    db,
    migrate,
    jwt,
    ma,
    cors,
    cache,
    limiter,
    talisman,
)


def create_app(config_name: str = "development") -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_by_name[config_name])

    # Trust one proxy hop (nginx / ALB) for client IP and scheme, so rate
    # limiting keys on the real client and HTTPS is detected correctly.
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    _load_keyvault_secrets(app)
    _check_production_secrets(app, config_name)
    _register_extensions(app)
    _register_blueprints(app)
    _register_error_handlers(app)
    _register_shell_context(app)

    from app.cli import register_cli

    register_cli(app)

    from app.celery_app import init_celery

    init_celery(app)

    # Import event listeners so @listen_for decorators register
    from app.events import listeners  # noqa: F401

    return app


def _load_keyvault_secrets(app: Flask) -> None:
    secret_name = app.config.get("AWS_SECRETS_NAME")
    if not secret_name:
        return

    from app.shared.keyvault import load_secrets_to_config

    load_secrets_to_config(app, secret_name, {
        "db-connection-string": "SQLALCHEMY_DATABASE_URI",
        "jwt-secret-key": "JWT_SECRET_KEY",
        "redis-url": "REDIS_URL",
        "celery-broker-url": "CELERY_BROKER_URL",
        "s3-bucket": "AWS_S3_BUCKET",
        "sns-topic-arn": "AWS_SNS_TOPIC_ARN",
    })


def _check_production_secrets(app: Flask, config_name: str) -> None:
    if config_name != "production":
        return
    insecure = [
        key for key in ("SECRET_KEY", "JWT_SECRET_KEY", "CREDENTIALS_ENCRYPTION_KEY")
        if app.config.get(key) in INSECURE_SECRET_DEFAULTS
    ]
    if not app.config.get("RECAPTCHA_SECRET_KEY"):
        insecure.append("RECAPTCHA_SECRET_KEY")
    if insecure:
        raise RuntimeError(f"Refusing to start: missing or insecure {', '.join(insecure)}")


def _register_extensions(app: Flask) -> None:
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    ma.init_app(app)
    cors.init_app(app)
    cache.init_app(app)
    limiter.init_app(app)
    # Security headers. HTTP->HTTPS redirect happens at the ingress, so Flask
    # doesn't force it (that would also break plain-HTTP health probes).
    talisman.init_app(
        app,
        force_https=False,
        strict_transport_security=True,
        strict_transport_security_max_age=31536000,
        content_security_policy={"default-src": "'none'", "frame-ancestors": "'none'"},
        frame_options="DENY",
        referrer_policy="strict-origin-when-cross-origin",
        session_cookie_secure=app.config["SESSION_COOKIE_SECURE"],
    )


def _register_blueprints(app: Flask) -> None:
    from app.auth.routes import auth_bp
    from app.users.routes import users_bp
    from app.sellers.routes import sellers_bp
    from app.stores.routes import stores_bp
    from app.products.routes import products_bp
    from app.inventory.routes import inventory_bp
    from app.carts.routes import carts_bp
    from app.orders.routes import orders_bp
    from app.payments.routes import payments_bp
    from app.shipping.routes import shipping_bp
    from app.promotions.routes import promotions_bp
    from app.reviews.routes import reviews_bp
    from app.questions.routes import questions_bp
    from app.notifications.routes import notifications_bp
    from app.chat.routes import chat_bp
    from app.admin.routes import admin_bp
    from app.checkout.routes import checkout_bp
    from app.appointments.routes import appointments_bp
    from app.pets.routes import pets_bp
    from app.vet.routes import vet_bp
    from app.shipping.admin_routes import carriers_admin_bp
    from app.payments.admin_routes import gateways_admin_bp
    from app.shared.uploads import uploads_bp

    prefix = "/api/v1"
    app.register_blueprint(auth_bp, url_prefix=f"{prefix}/auth")
    app.register_blueprint(users_bp, url_prefix=f"{prefix}/users")
    app.register_blueprint(sellers_bp, url_prefix=f"{prefix}/sellers")
    app.register_blueprint(stores_bp, url_prefix=f"{prefix}/stores")
    app.register_blueprint(products_bp, url_prefix=f"{prefix}/products")
    app.register_blueprint(inventory_bp, url_prefix=f"{prefix}/inventory")
    app.register_blueprint(carts_bp, url_prefix=f"{prefix}/carts")
    app.register_blueprint(orders_bp, url_prefix=f"{prefix}/orders")
    app.register_blueprint(payments_bp, url_prefix=f"{prefix}/payments")
    app.register_blueprint(shipping_bp, url_prefix=f"{prefix}/shipping")
    app.register_blueprint(promotions_bp, url_prefix=f"{prefix}/promotions")
    app.register_blueprint(reviews_bp, url_prefix=f"{prefix}/reviews")
    app.register_blueprint(questions_bp, url_prefix=f"{prefix}/questions")
    app.register_blueprint(notifications_bp, url_prefix=f"{prefix}/notifications")
    app.register_blueprint(chat_bp, url_prefix=f"{prefix}/chat")
    app.register_blueprint(admin_bp, url_prefix=f"{prefix}/admin")
    app.register_blueprint(checkout_bp, url_prefix=f"{prefix}/checkout")
    app.register_blueprint(appointments_bp, url_prefix=f"{prefix}/appointments")
    app.register_blueprint(pets_bp, url_prefix=f"{prefix}/pets")
    app.register_blueprint(vet_bp, url_prefix=f"{prefix}/vet")
    app.register_blueprint(carriers_admin_bp, url_prefix=f"{prefix}/admin/carriers")
    app.register_blueprint(gateways_admin_bp, url_prefix=f"{prefix}/admin/payment-gateways")
    app.register_blueprint(uploads_bp, url_prefix=f"{prefix}/uploads")

    @app.get(f"{prefix}/health")
    def health():
        return {"status": "ok"}, 200


def _register_error_handlers(app: Flask) -> None:
    from app.shared.errors import register_error_handlers

    register_error_handlers(app)


def _register_shell_context(app: Flask) -> None:
    @app.shell_context_processor
    def make_shell_context():
        return {"db": db}
