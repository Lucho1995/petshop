from marshmallow import fields, validate

from app.extensions import ma


class CategorySchema(ma.Schema):
    id = fields.String(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    slug = fields.String(dump_only=True)
    description = fields.String()
    parent_id = fields.String(allow_none=True)
    image_url = fields.String(dump_only=True)


class ProductImageSchema(ma.Schema):
    id = fields.String(dump_only=True)
    url = fields.String(dump_only=True)
    alt_text = fields.String()
    sort_order = fields.Integer()
    is_primary = fields.Boolean()


class ProductVariantSchema(ma.Schema):
    id = fields.String(dump_only=True)
    sku = fields.String(required=True, validate=validate.Length(min=1, max=100))
    name = fields.String(required=True, validate=validate.Length(min=1, max=200))
    price = fields.Decimal(required=True, as_string=True)
    attributes = fields.Dict()
    is_active = fields.Boolean()
    stock = fields.Method("get_stock")

    def get_stock(self, obj):
        if obj.inventory:
            return obj.inventory.quantity
        return 0


class ProductSchema(ma.Schema):
    id = fields.String(dump_only=True)
    store_id = fields.String(required=True)
    name = fields.String(required=True, validate=validate.Length(min=1, max=300))
    slug = fields.String(dump_only=True)
    description = fields.String()
    base_price = fields.Decimal(required=True, as_string=True)
    currency = fields.String(validate=validate.Length(max=3))
    is_active = fields.Boolean(dump_only=True)
    is_featured = fields.Boolean()
    pet_type = fields.String(validate=validate.Length(max=50))
    brand = fields.String(validate=validate.Length(max=100))
    weight = fields.Float()
    weight_unit = fields.String(validate=validate.Length(max=10))
    categories = fields.List(fields.String(), load_only=True)
    category_list = fields.Nested(CategorySchema, many=True, dump_only=True, attribute="categories")
    variants = fields.Nested(ProductVariantSchema, many=True, dump_only=True)
    images = fields.Method("get_images")
    created_at = fields.DateTime(dump_only=True)

    def get_images(self, obj):
        images = obj.images.order_by(None).all() if hasattr(obj.images, 'order_by') else []
        return ProductImageSchema(many=True).dump(images)


class ProductListSchema(ma.Schema):
    id = fields.String()
    name = fields.String()
    slug = fields.String()
    base_price = fields.Decimal(as_string=True)
    pet_type = fields.String()
    brand = fields.String()
    is_featured = fields.Boolean()
    primary_image = fields.Method("get_primary_image")
    created_at = fields.DateTime()

    def get_primary_image(self, obj):
        img = obj.images.filter_by(is_primary=True).first()
        return img.url if img else None


category_schema = CategorySchema()
categories_schema = CategorySchema(many=True)
product_schema = ProductSchema()
products_schema = ProductListSchema(many=True)
variant_schema = ProductVariantSchema()
variants_schema = ProductVariantSchema(many=True)
