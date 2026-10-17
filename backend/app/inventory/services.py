from app.extensions import db
from app.inventory.models import Inventory, InventoryLog
from app.products.models import ProductVariant
from app.shared.errors import NotFoundError, AppError, ForbiddenError


class InventoryService:
    @staticmethod
    def check_variant_owner(variant_id: str, user_id: str, is_admin: bool = False) -> None:
        """Raise unless the user is an admin or owns the variant's store."""
        variant = ProductVariant.get_by_id(variant_id)
        if not variant:
            raise NotFoundError("Variant not found")
        if not is_admin and variant.product.store.seller.user_id != user_id:
            raise ForbiddenError("Not your product")

    @staticmethod
    def set_stock(variant_id: str, quantity: int, notes: str = None) -> Inventory:
        variant = ProductVariant.get_by_id(variant_id)
        if not variant:
            raise NotFoundError("Variant not found")

        inventory = Inventory.query.filter_by(variant_id=variant_id).first()
        if not inventory:
            inventory = Inventory(variant_id=variant_id, quantity=quantity)
            db.session.add(inventory)
        else:
            old_qty = inventory.quantity
            inventory.quantity = quantity

        db.session.flush()

        log = InventoryLog(
            variant_id=variant_id,
            action="restock",
            quantity_change=quantity - (old_qty if 'old_qty' in dir() else 0),
            quantity_after=inventory.quantity,
            notes=notes,
        )
        db.session.add(log)
        db.session.commit()

        return inventory

    @staticmethod
    def get_stock(variant_id: str) -> Inventory:
        inventory = Inventory.query.filter_by(variant_id=variant_id).first()
        if not inventory:
            raise NotFoundError("Inventory record not found")
        return inventory

    @staticmethod
    def reserve_stock(variant_id: str, qty: int, reference_id: str = None) -> Inventory:
        inventory = Inventory.query.filter_by(variant_id=variant_id).first()
        if not inventory:
            raise NotFoundError("Inventory record not found")
        if not inventory.reserve(qty):
            raise AppError("Insufficient stock", status_code=409)

        log = InventoryLog(
            variant_id=variant_id,
            action="reserve",
            quantity_change=-qty,
            quantity_after=inventory.available,
            reference_id=reference_id,
        )
        db.session.add(log)
        db.session.commit()
        return inventory

    @staticmethod
    def release_stock(variant_id: str, qty: int, reference_id: str = None) -> Inventory:
        inventory = Inventory.query.filter_by(variant_id=variant_id).first()
        if not inventory:
            raise NotFoundError("Inventory record not found")

        inventory.release(qty)

        log = InventoryLog(
            variant_id=variant_id,
            action="release",
            quantity_change=qty,
            quantity_after=inventory.available,
            reference_id=reference_id,
        )
        db.session.add(log)
        db.session.commit()
        return inventory

    @staticmethod
    def confirm_sale(variant_id: str, qty: int, reference_id: str = None) -> Inventory:
        inventory = Inventory.query.filter_by(variant_id=variant_id).first()
        if not inventory:
            raise NotFoundError("Inventory record not found")

        inventory.confirm_sale(qty)

        log = InventoryLog(
            variant_id=variant_id,
            action="sale",
            quantity_change=-qty,
            quantity_after=inventory.quantity,
            reference_id=reference_id,
        )
        db.session.add(log)
        db.session.commit()
        return inventory
