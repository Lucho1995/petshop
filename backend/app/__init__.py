from flask import Flask

from app.config import config_by_name
from app.extensions import (
    db,
    migrate,
    jwt,
    ma,
    cors,
    cache,
    limiter,
)


def create_app(config_name: str = "development") -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_by_name[config_name])

    _load_keyvault_secrets(app)
    _register_extensions(app)
    _register_blueprints(app)
    _register_error_handlers(app)
    _register_shell_context(app)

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


def _register_extensions(app: Flask) -> None:
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    ma.init_app(app)
    cors.init_app(app)
    cache.init_app(app)
    limiter.init_app(app)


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
