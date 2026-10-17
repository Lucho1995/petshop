from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.questions.schemas import (
    question_schema,
    questions_schema,
    answer_schema,
    answer_input_schema,
)
from app.questions.services import QuestionService
from app.shared.pagination import paginate

questions_bp = Blueprint("questions", __name__)


@questions_bp.route("/", methods=["POST"])
@jwt_required()
def ask_question():
    data = question_schema.load(request.get_json())
    question = QuestionService.ask_question(get_jwt_identity(), data)
    return jsonify(question_schema.dump(question)), 201


@questions_bp.route("/<question_id>/answer", methods=["POST"])
@jwt_required()
def answer_question(question_id):
    text = answer_input_schema.load(request.get_json())["text"]
    answer = QuestionService.answer_question(get_jwt_identity(), question_id, text)
    return jsonify(answer_schema.dump(answer)), 201


@questions_bp.route("/product/<product_id>", methods=["GET"])
def list_product_questions(product_id):
    query = QuestionService.list_product_questions(product_id)
    return jsonify(paginate(query, questions_schema)), 200
