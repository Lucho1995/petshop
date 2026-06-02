from app.extensions import db
from app.shared.base_model import BaseModel


class Conversation(BaseModel):
    __tablename__ = "conversations"

    buyer_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    seller_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    product_id = db.Column(db.String(36), db.ForeignKey("products.id"), nullable=True)
    subject = db.Column(db.String(200))
    is_active = db.Column(db.Boolean, default=True)

    buyer = db.relationship("User", foreign_keys=[buyer_id], backref="conversations_as_buyer")
    seller = db.relationship("User", foreign_keys=[seller_id], backref="conversations_as_seller")
    product = db.relationship("Product", backref="conversations")
    messages = db.relationship("Message", back_populates="conversation", lazy="dynamic", cascade="all, delete-orphan")

    __table_args__ = (
        db.UniqueConstraint("buyer_id", "seller_id", "product_id", name="uq_conversation"),
    )

    def __repr__(self):
        return f"<Conversation buyer={self.buyer_id} seller={self.seller_id}>"


class Message(BaseModel):
    __tablename__ = "messages"

    conversation_id = db.Column(db.String(36), db.ForeignKey("conversations.id"), nullable=False)
    sender_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    text = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False)

    conversation = db.relationship("Conversation", back_populates="messages")
    sender = db.relationship("User", backref="sent_messages")

    def __repr__(self):
        return f"<Message conv={self.conversation_id} sender={self.sender_id}>"
