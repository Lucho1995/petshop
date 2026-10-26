"""Payment gateway accounts (connections): create, update, test, build a gateway instance."""
import logging
from datetime import datetime, timezone

from app.extensions import db
from app.shared.config_fields import split_config
from app.shared.credentials import decrypt_secrets, encrypt_secrets, mask
from app.shared.errors import AppError, ConflictError, NotFoundError
from app.shared.http import ApiError
from app.payments.gateways.base import PaymentGateway
from app.payments.gateways.registry import get_gateway_class
from app.payments.models import PaymentGatewayAccount

logger = logging.getLogger(__name__)


class PaymentGatewayAccountService:
    @staticmethod
    def list(store_id: str | None = None):
        query = PaymentGatewayAccount.query
        if store_id:
            query = query.filter_by(store_id=store_id)
        return query.order_by(PaymentGatewayAccount.name).all()

    @staticmethod
    def get(account_id: str) -> PaymentGatewayAccount:
        account = db.session.get(PaymentGatewayAccount, account_id)
        if not account:
            raise NotFoundError("Payment gateway account not found")
        return account

    @staticmethod
    def _gateway_class(key: str) -> type[PaymentGateway]:
        try:
            return get_gateway_class(key)
        except KeyError:
            raise AppError("Unknown payment gateway", 422, {"gateway": ["Unknown gateway"]})

    @staticmethod
    def _check_store(store_id: str | None) -> None:
        if store_id:
            from app.stores.models import Store

            if not db.session.get(Store, store_id):
                raise AppError("Store not found", 422, {"store_id": ["Not found"]})

    @staticmethod
    def create(data: dict, user_id: str) -> PaymentGatewayAccount:
        cls = PaymentGatewayAccountService._gateway_class(data["gateway"])
        PaymentGatewayAccountService._check_store(data.get("store_id"))
        settings, secrets = split_config(cls.config_schema, data.get("config") or {})
        account = PaymentGatewayAccount(
            gateway=cls.key, name=data["name"].strip(), environment=data.get("environment", "sandbox"),
            store_id=data.get("store_id"), settings=settings, credentials_encrypted=encrypt_secrets(secrets),
            updated_by=user_id,
        )
        db.session.add(account)
        db.session.commit()
        logger.info("Payment gateway account %s (%s) created by %s", account.id, account.gateway, user_id)
        return account

    @staticmethod
    def update(account_id: str, data: dict, user_id: str) -> PaymentGatewayAccount:
        account = PaymentGatewayAccountService.get(account_id)
        cls = PaymentGatewayAccountService._gateway_class(account.gateway)
        for key in ("name", "environment", "is_active"):
            if key in data:
                setattr(account, key, data[key].strip() if key == "name" else data[key])
        if "store_id" in data:
            PaymentGatewayAccountService._check_store(data["store_id"])
            account.store_id = data["store_id"]
        if "config" in data:
            merged = {**(account.settings or {}), **(data["config"] or {})}
            settings, secrets = split_config(cls.config_schema, merged, decrypt_secrets(account.credentials_encrypted))
            account.settings = settings
            account.credentials_encrypted = encrypt_secrets(secrets)
            account.last_check_ok = None  # credentials changed: test again
        account.updated_by = user_id
        db.session.commit()
        logger.info("Payment gateway account %s updated by %s", account.id, user_id)
        return account

    @staticmethod
    def delete(account_id: str) -> None:
        from app.checkout.models import PaymentMethod

        account = PaymentGatewayAccountService.get(account_id)
        if PaymentMethod.query.filter_by(account_id=account.id).first():
            raise ConflictError("This account is used by payment methods: deactivate it instead")
        db.session.delete(account)
        db.session.commit()

    @staticmethod
    def build(account: PaymentGatewayAccount) -> PaymentGateway:
        cls = get_gateway_class(account.gateway)
        return cls(settings=account.settings or {}, secrets=decrypt_secrets(account.credentials_encrypted),
                   environment=account.environment, account_id=account.id)

    @staticmethod
    def test(account_id: str) -> PaymentGatewayAccount:
        account = PaymentGatewayAccountService.get(account_id)
        try:
            result = PaymentGatewayAccountService.build(account).test_connection()
            ok, message = result.ok, result.message
        except ApiError as exc:
            ok, message = False, str(exc)
        except Exception:  # noqa: BLE001 - surface a safe message, keep details in logs
            logger.exception("Payment gateway connection test failed for %s", account.id)
            ok, message = False, "Error inesperado al probar la conexión"
        account.last_check_at = datetime.now(timezone.utc)
        account.last_check_ok = ok
        account.last_error = None if ok else message[:500]
        db.session.commit()
        return account

    @staticmethod
    def masked_secrets(account: PaymentGatewayAccount) -> dict:
        return {k: mask(v) for k, v in decrypt_secrets(account.credentials_encrypted).items()}
