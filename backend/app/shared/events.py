import json
import logging
from typing import Any

from flask import current_app
from azure.servicebus import ServiceBusClient, ServiceBusMessage
from azure.identity import DefaultAzureCredential

logger = logging.getLogger(__name__)


class EventBus:
    """Azure Service Bus integration for domain events."""

    @staticmethod
    def _get_client() -> ServiceBusClient:
        conn_str = current_app.config.get("AZURE_SERVICEBUS_CONNECTION_STRING")
        if conn_str:
            return ServiceBusClient.from_connection_string(conn_str)
        namespace = current_app.config.get("AZURE_SERVICEBUS_NAMESPACE")
        return ServiceBusClient(
            fully_qualified_namespace=namespace,
            credential=DefaultAzureCredential(),
        )

    @staticmethod
    def publish(topic: str, event_type: str, payload: dict[str, Any]) -> bool:
        """Publish an event to an Azure Service Bus topic.

        Args:
            topic: The Service Bus topic name (e.g., 'orders', 'payments')
            event_type: Event type identifier (e.g., 'order.created', 'payment.completed')
            payload: Event data dictionary
        """
        try:
            message_body = json.dumps({
                "event_type": event_type,
                "payload": payload,
            })

            client = EventBus._get_client()
            with client:
                sender = client.get_topic_sender(topic_name=topic)
                with sender:
                    message = ServiceBusMessage(
                        body=message_body,
                        content_type="application/json",
                        subject=event_type,
                        application_properties={
                            "event_type": event_type,
                        },
                    )
                    sender.send_messages(message)

            logger.info(f"Event published: {event_type} to topic '{topic}'")
            return True
        except Exception as e:
            logger.error(f"Failed to publish event {event_type}: {e}")
            return False

    @staticmethod
    def publish_order_created(order_id: str, user_id: str, total: float) -> bool:
        return EventBus.publish("orders", "order.created", {
            "order_id": order_id,
            "user_id": user_id,
            "total": total,
        })

    @staticmethod
    def publish_order_status_changed(order_id: str, old_status: str, new_status: str) -> bool:
        return EventBus.publish("orders", "order.status_changed", {
            "order_id": order_id,
            "old_status": old_status,
            "new_status": new_status,
        })

    @staticmethod
    def publish_payment_completed(payment_id: str, order_id: str, amount: float) -> bool:
        return EventBus.publish("payments", "payment.completed", {
            "payment_id": payment_id,
            "order_id": order_id,
            "amount": amount,
        })

    @staticmethod
    def publish_payment_failed(payment_id: str, order_id: str, reason: str) -> bool:
        return EventBus.publish("payments", "payment.failed", {
            "payment_id": payment_id,
            "order_id": order_id,
            "reason": reason,
        })

    @staticmethod
    def publish_seller_approved(seller_id: str, user_id: str) -> bool:
        return EventBus.publish("sellers", "seller.approved", {
            "seller_id": seller_id,
            "user_id": user_id,
        })

    @staticmethod
    def publish_low_stock(variant_id: str, product_name: str, current_qty: int) -> bool:
        return EventBus.publish("inventory", "inventory.low_stock", {
            "variant_id": variant_id,
            "product_name": product_name,
            "current_quantity": current_qty,
        })


class EventConsumer:
    """Consumer for Azure Service Bus subscriptions."""

    @staticmethod
    def consume(topic: str, subscription: str, handler, max_messages: int = 10) -> None:
        """Consume messages from a Service Bus subscription.

        Args:
            topic: Topic name
            subscription: Subscription name
            handler: Callable that receives (event_type, payload) dict
            max_messages: Max messages to receive per batch
        """
        try:
            client = EventBus._get_client()
            with client:
                receiver = client.get_subscription_receiver(
                    topic_name=topic,
                    subscription_name=subscription,
                    max_wait_time=5,
                )
                with receiver:
                    messages = receiver.receive_messages(
                        max_message_count=max_messages,
                        max_wait_time=5,
                    )
                    for msg in messages:
                        try:
                            body = json.loads(str(msg))
                            handler(body["event_type"], body["payload"])
                            receiver.complete_message(msg)
                        except Exception as e:
                            logger.error(f"Error processing message: {e}")
                            receiver.abandon_message(msg)
        except Exception as e:
            logger.error(f"Error consuming from {topic}/{subscription}: {e}")
