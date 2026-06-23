from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass
class PaymentResult:
    success: bool
    external_id: Optional[str] = None
    status: str = "pending"
    redirect_url: Optional[str] = None
    error_message: Optional[str] = None
    raw_response: Optional[dict] = None


@dataclass
class RefundResult:
    success: bool
    external_id: Optional[str] = None
    error_message: Optional[str] = None
    raw_response: Optional[dict] = None


class PaymentProvider(ABC):
    @abstractmethod
    def create_payment(
        self,
        amount: float,
        currency: str,
        order_id: str,
        description: str,
        customer_email: str,
        return_url: str,
        **kwargs,
    ) -> PaymentResult:
        pass

    @abstractmethod
    def verify_payment(self, external_id: str) -> PaymentResult:
        pass

    @abstractmethod
    def refund_payment(self, external_id: str, amount: float = None) -> RefundResult:
        pass

    @abstractmethod
    def handle_webhook(self, payload, headers: dict) -> PaymentResult:
        """Handle provider webhook.

        :param payload: raw request body (bytes for Stripe, dict for MercadoPago)
        :param headers: request headers dict
        """
        pass
