from app.extensions import db
from app.questions.models import Question, Answer
from app.products.models import Product
from app.shared.errors import NotFoundError, ForbiddenError


class QuestionService:
    @staticmethod
    def ask_question(user_id: str, data: dict) -> Question:
        product = Product.get_by_id(data["product_id"])
        if not product:
            raise NotFoundError("Product not found")

        question = Question(
            user_id=user_id,
            product_id=data["product_id"],
            text=data["text"],
        )
        question.save()
        return question

    @staticmethod
    def answer_question(user_id: str, question_id: str, text: str) -> Answer:
        question = Question.get_by_id(question_id)
        if not question:
            raise NotFoundError("Question not found")

        if question.answer:
            raise ForbiddenError("Question already answered")

        store_owner_id = question.product.store.seller.user_id
        if store_owner_id != user_id:
            raise ForbiddenError("Only the store owner can answer")

        answer = Answer(
            question_id=question.id,
            user_id=user_id,
            text=text,
        )
        answer.save()
        return answer

    @staticmethod
    def list_product_questions(product_id: str):
        return Question.query.filter_by(
            product_id=product_id, is_public=True
        ).order_by(Question.created_at.desc())

    @staticmethod
    def list_seller_pending_questions(user_id: str):
        return Question.query.join(Product).join(
            Product.store
        ).filter(
            Question.answer == None,
        ).order_by(Question.created_at.desc())
