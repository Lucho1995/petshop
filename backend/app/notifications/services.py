from app.extensions import db
from app.notifications.models import Notification
from app.shared.errors import NotFoundError


class NotificationService:
    @staticmethod
    def create_notification(
        user_id: str,
        type: str,
        title: str,
        message: str,
        reference_type: str = None,
        reference_id: str = None,
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            type=type,
            title=title,
            message=message,
            reference_type=reference_type,
            reference_id=reference_id,
        )
        notification.save()
        return notification

    @staticmethod
    def list_user_notifications(user_id: str):
        return Notification.query.filter_by(user_id=user_id).order_by(
            Notification.created_at.desc()
        )

    @staticmethod
    def mark_as_read(notification_id: str, user_id: str) -> Notification:
        notif = Notification.query.filter_by(id=notification_id, user_id=user_id).first()
        if not notif:
            raise NotFoundError("Notification not found")
        notif.is_read = True
        db.session.commit()
        return notif

    @staticmethod
    def mark_all_as_read(user_id: str) -> int:
        count = Notification.query.filter_by(user_id=user_id, is_read=False).update(
            {"is_read": True}
        )
        db.session.commit()
        return count

    @staticmethod
    def unread_count(user_id: str) -> int:
        return Notification.query.filter_by(user_id=user_id, is_read=False).count()
