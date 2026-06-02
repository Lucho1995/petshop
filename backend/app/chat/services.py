from app.extensions import db
from app.chat.models import Conversation, Message
from app.shared.errors import NotFoundError, ForbiddenError


class ChatService:
    @staticmethod
    def start_conversation(user_id: str, data: dict) -> Conversation:
        existing = Conversation.query.filter_by(
            buyer_id=user_id,
            seller_id=data["seller_id"],
            product_id=data.get("product_id"),
        ).first()

        if existing:
            conv = existing
        else:
            conv = Conversation(
                buyer_id=user_id,
                seller_id=data["seller_id"],
                product_id=data.get("product_id"),
                subject=data.get("subject"),
            )
            db.session.add(conv)
            db.session.flush()

        msg = Message(
            conversation_id=conv.id,
            sender_id=user_id,
            text=data["message"],
        )
        db.session.add(msg)
        db.session.commit()
        return conv

    @staticmethod
    def send_message(user_id: str, conversation_id: str, text: str) -> Message:
        conv = Conversation.get_by_id(conversation_id)
        if not conv:
            raise NotFoundError("Conversation not found")
        if user_id not in (conv.buyer_id, conv.seller_id):
            raise ForbiddenError("Not a participant")

        msg = Message(
            conversation_id=conversation_id,
            sender_id=user_id,
            text=text,
        )
        msg.save()
        return msg

    @staticmethod
    def list_conversations(user_id: str):
        return Conversation.query.filter(
            db.or_(
                Conversation.buyer_id == user_id,
                Conversation.seller_id == user_id,
            )
        ).order_by(Conversation.updated_at.desc())

    @staticmethod
    def get_messages(user_id: str, conversation_id: str):
        conv = Conversation.get_by_id(conversation_id)
        if not conv:
            raise NotFoundError("Conversation not found")
        if user_id not in (conv.buyer_id, conv.seller_id):
            raise ForbiddenError("Not a participant")

        Message.query.filter_by(
            conversation_id=conversation_id, is_read=False
        ).filter(
            Message.sender_id != user_id
        ).update({"is_read": True})
        db.session.commit()

        return conv.messages.order_by(Message.created_at.asc())
