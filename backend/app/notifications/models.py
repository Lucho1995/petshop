from app.extensions import db
from app.shared.base_model import BaseModel


class Notification(BaseModel):
    __tablename__ = "notifications"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    type = db.Column(db.String(50), nullable=False)  # order_update, new_question, payment, promotion
    title = db.Column(db.String(200), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False)
    reference_type = db.Column(db.String(50))  # order, product, question
    reference_id = db.Column(db.String(36))
    metadata_json = db.Column(db.JSON, default=dict)

    user = db.relationship("User", backref="notifications")

    def __repr__(self):
        return f"<Notification {self.type} user={self.user_id}>"
