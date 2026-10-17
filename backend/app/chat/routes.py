from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.chat.schemas import (
    conversation_schema,
    conversations_schema,
    message_schema,
    message_input_schema,
    messages_schema,
    start_conversation_schema,
)
from app.chat.services import ChatService
from app.shared.pagination import paginate

chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/conversations", methods=["POST"])
@jwt_required()
def start_conversation():
    data = start_conversation_schema.load(request.get_json())
    conv = ChatService.start_conversation(get_jwt_identity(), data)
    return jsonify(conversation_schema.dump(conv)), 201


@chat_bp.route("/conversations", methods=["GET"])
@jwt_required()
def list_conversations():
    query = ChatService.list_conversations(get_jwt_identity())
    return jsonify(paginate(query, conversations_schema)), 200


@chat_bp.route("/conversations/<conversation_id>/messages", methods=["GET"])
@jwt_required()
def get_messages(conversation_id):
    query = ChatService.get_messages(get_jwt_identity(), conversation_id)
    return jsonify(paginate(query, messages_schema)), 200


@chat_bp.route("/conversations/<conversation_id>/messages", methods=["POST"])
@jwt_required()
def send_message(conversation_id):
    text = message_input_schema.load(request.get_json())["text"]
    msg = ChatService.send_message(get_jwt_identity(), conversation_id, text)
    return jsonify(message_schema.dump(msg)), 201
