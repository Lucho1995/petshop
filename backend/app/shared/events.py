import json
import logging
from typing import Any

import boto3
from botocore.exceptions import ClientError
from flask import current_app

logger = logging.getLogger(__name__)


class EventBus:
    """AWS SNS/SQS integration for domain events."""

    @staticmethod
    def _get_sns_client():
        region = current_app.config.get("AWS_REGION", "us-east-1")
        return boto3.client("sns", region_name=region)

    @staticmethod
    def _get_sqs_client():
        region = current_app.config.get("AWS_REGION", "us-east-1")
        return boto3.client("sqs", region_name=region)

    @staticmethod
    def _get_topic_arn(topic: str) -> str:
        """Resolve a topic name to its SNS ARN via config."""
        arn = current_app.config.get("AWS_SNS_TOPIC_ARN", "")
        if arn:
            # Replace the last segment with the topic name
            # arn:aws:sns:region:account:petshop-<topic>
            base = arn.rsplit(":", 1)[0]
            return f"{base}:petshop-{topic}"
        return ""

    @staticmethod
    def publish(topic: str, event_type: str, payload: dict[str, Any]) -> bool:
        """Publish an event to an AWS SNS topic.

        Args:
            topic: Logical topic name (e.g., 'orders', 'payments')
            event_type: Event type identifier (e.g., 'order.created', 'payment.completed')
            payload: Event data dictionary
        """
        try:
            sns = EventBus._get_sns_client()
            topic_arn = EventBus._get_topic_arn(topic)
            if not topic_arn:
                logger.warning(f"No SNS topic ARN configured for '{topic}', skipping publish")
                return False

            message_body = json.dumps({
                "event_type": event_type,
                "payload": payload,
            })

            sns.publish(
                TopicArn=topic_arn,
                Message=message_body,
                MessageAttributes={
                    "event_type": {
                        "DataType": "String",
                        "StringValue": event_type,
                    },
                },
            )

            logger.info(f"Event published: {event_type} to topic '{topic}'")
            return True
        except ClientError as e:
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
    """Consumer for AWS SQS queues (subscribed to SNS topics)."""

    @staticmethod
    def consume(queue_url: str, handler, max_messages: int = 10) -> None:
        """Consume messages from an SQS queue.

        Args:
            queue_url: The SQS queue URL
            handler: Callable that receives (event_type, payload) dict
            max_messages: Max messages to receive per batch
        """
        try:
            sqs = EventBus._get_sqs_client()
            response = sqs.receive_message(
                QueueUrl=queue_url,
                MaxNumberOfMessages=min(max_messages, 10),
                WaitTimeSeconds=5,
                MessageAttributeNames=["All"],
            )

            for msg in response.get("Messages", []):
                try:
                    # SNS wraps the message in an envelope
                    outer = json.loads(msg["Body"])
                    body = json.loads(outer.get("Message", msg["Body"]))
                    handler(body["event_type"], body["payload"])
                    sqs.delete_message(
                        QueueUrl=queue_url,
                        ReceiptHandle=msg["ReceiptHandle"],
                    )
                except Exception as e:
                    logger.error(f"Error processing message: {e}")
        except ClientError as e:
            logger.error(f"Error consuming from {queue_url}: {e}")
