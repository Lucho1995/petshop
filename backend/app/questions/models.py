from app.extensions import db
from app.shared.base_model import BaseModel


class Question(BaseModel):
    __tablename__ = "questions"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    product_id = db.Column(db.String(36), db.ForeignKey("products.id"), nullable=False)
    text = db.Column(db.Text, nullable=False)
    is_public = db.Column(db.Boolean, default=True)

    user = db.relationship("User", backref="questions")
    product = db.relationship("Product", backref="questions")
    answer = db.relationship("Answer", back_populates="question", uselist=False, cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Question product={self.product_id}>"


class Answer(BaseModel):
    __tablename__ = "answers"

    question_id = db.Column(db.String(36), db.ForeignKey("questions.id"), unique=True, nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    text = db.Column(db.Text, nullable=False)

    question = db.relationship("Question", back_populates="answer")
    user = db.relationship("User", backref="answers")

    def __repr__(self):
        return f"<Answer question={self.question_id}>"
