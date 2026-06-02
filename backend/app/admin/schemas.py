from marshmallow import Schema, fields


class DashboardStatsSchema(Schema):
    total_users = fields.Integer()
    total_products = fields.Integer()
    total_orders = fields.Integer()
    total_stores = fields.Integer()
    total_sellers = fields.Integer()
    pending_sellers = fields.Integer()
    revenue = fields.Float()
    orders_by_status = fields.Dict(keys=fields.String(), values=fields.Integer())


class AdminUserSchema(Schema):
    id = fields.String(dump_only=True)
    email = fields.Email(dump_only=True)
    first_name = fields.String()
    last_name = fields.String()
    phone = fields.String()
    is_active = fields.Boolean()
    is_verified = fields.Boolean()
    role = fields.Method("get_role")
    created_at = fields.DateTime(dump_only=True)

    def get_role(self, obj):
        return obj.role.name if obj.role else None


class AdminUpdateUserSchema(Schema):
    first_name = fields.String()
    last_name = fields.String()
    phone = fields.String()
    is_active = fields.Boolean()
    is_verified = fields.Boolean()
    role = fields.String()


class AdminProductSchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String()
    slug = fields.String()
    base_price = fields.Decimal(as_string=True)
    pet_type = fields.String()
    brand = fields.String()
    is_active = fields.Boolean()
    is_featured = fields.Boolean()
    store_name = fields.Method("get_store_name")
    created_at = fields.DateTime(dump_only=True)

    def get_store_name(self, obj):
        return obj.store.name if obj.store else None


class AdminOrderSchema(Schema):
    id = fields.String(dump_only=True)
    order_number = fields.String()
    status = fields.String()
    subtotal = fields.Decimal(as_string=True)
    total = fields.Decimal(as_string=True)
    user_email = fields.Method("get_user_email")
    user_name = fields.Method("get_user_name")
    created_at = fields.DateTime(dump_only=True)

    def get_user_email(self, obj):
        return obj.user.email if obj.user else None

    def get_user_name(self, obj):
        return obj.user.full_name if obj.user else None


class AdminStoreSchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String()
    slug = fields.String()
    is_active = fields.Boolean()
    seller_name = fields.Method("get_seller_name")
    created_at = fields.DateTime(dump_only=True)

    def get_seller_name(self, obj):
        return obj.seller.user.full_name if obj.seller and obj.seller.user else None


class AdminSellerSchema(Schema):
    id = fields.String(dump_only=True)
    business_name = fields.String()
    tax_id = fields.String()
    is_approved = fields.Boolean()
    user_email = fields.Method("get_user_email")
    user_name = fields.Method("get_user_name")
    created_at = fields.DateTime(dump_only=True)

    def get_user_email(self, obj):
        return obj.user.email if obj.user else None

    def get_user_name(self, obj):
        return obj.user.full_name if obj.user else None
