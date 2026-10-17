from marshmallow import Schema, fields, validate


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
    description = fields.String()
    base_price = fields.Decimal(as_string=True)
    currency = fields.String()
    pet_type = fields.String()
    brand = fields.String()
    weight = fields.Float()
    weight_unit = fields.String()
    is_active = fields.Boolean()
    is_featured = fields.Boolean()
    store_name = fields.Method("get_store_name")
    created_at = fields.DateTime(dump_only=True)

    def get_store_name(self, obj):
        return obj.store.name if obj.store else None


class AdminUpdateProductSchema(Schema):
    name = fields.String(validate=validate.Length(min=2, max=300))
    description = fields.String()
    base_price = fields.Decimal(as_string=True)
    currency = fields.String()
    pet_type = fields.String()
    brand = fields.String()
    weight = fields.Float()
    weight_unit = fields.String()
    is_featured = fields.Boolean()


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
    description = fields.String()
    logo_url = fields.String()
    banner_url = fields.String()
    is_active = fields.Boolean()
    seller_name = fields.Method("get_seller_name")
    has_physical_store = fields.Boolean()
    address = fields.String()
    latitude = fields.Float()
    longitude = fields.Float()
    created_at = fields.DateTime(dump_only=True)

    def get_seller_name(self, obj):
        return obj.seller.user.full_name if obj.seller and obj.seller.user else None


class AdminUpdateStoreSchema(Schema):
    name = fields.String(validate=validate.Length(min=2, max=200))
    description = fields.String()
    has_physical_store = fields.Boolean()
    address = fields.String()
    latitude = fields.Float()
    longitude = fields.Float()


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


class AdminPaymentMethodSchema(Schema):
    id = fields.String(dump_only=True)
    code = fields.String(required=True)
    name = fields.String(required=True)
    description = fields.String(allow_none=True)
    provider = fields.String(required=True)
    icon_url = fields.String(allow_none=True)
    is_active = fields.Boolean()
    sort_order = fields.Integer()
    min_amount = fields.Decimal(as_string=True)
    max_amount = fields.Decimal(as_string=True, allow_none=True)
    surcharge_percent = fields.Decimal(as_string=True)
    installments_available = fields.List(fields.Integer())
    created_at = fields.DateTime(dump_only=True)


class AdminCreatePaymentMethodSchema(Schema):
    code = fields.String(required=True)
    name = fields.String(required=True)
    description = fields.String()
    provider = fields.String(required=True)
    icon_url = fields.String()
    is_active = fields.Boolean(load_default=True)
    sort_order = fields.Integer(load_default=0)
    min_amount = fields.Float(load_default=0)
    max_amount = fields.Float(allow_none=True)
    surcharge_percent = fields.Float(load_default=0)
    installments_available = fields.List(fields.Integer(), load_default=[1])


class AdminShippingMethodSchema(Schema):
    id = fields.String(dump_only=True)
    code = fields.String(required=True)
    name = fields.String(required=True)
    description = fields.String(allow_none=True)
    carrier = fields.String(required=True)
    icon_url = fields.String(allow_none=True)
    is_active = fields.Boolean()
    sort_order = fields.Integer()
    base_cost = fields.Decimal(as_string=True)
    free_shipping_threshold = fields.Decimal(as_string=True, allow_none=True)
    estimated_days_min = fields.Integer()
    estimated_days_max = fields.Integer()
    max_weight_kg = fields.Float(allow_none=True)
    zones = fields.List(fields.Dict())
    created_at = fields.DateTime(dump_only=True)


class AdminCreateShippingMethodSchema(Schema):
    code = fields.String(required=True)
    name = fields.String(required=True)
    description = fields.String()
    carrier = fields.String(required=True)
    icon_url = fields.String()
    is_active = fields.Boolean(load_default=True)
    sort_order = fields.Integer(load_default=0)
    base_cost = fields.Float(load_default=0)
    free_shipping_threshold = fields.Float(allow_none=True)
    estimated_days_min = fields.Integer(load_default=1)
    estimated_days_max = fields.Integer(load_default=5)
    max_weight_kg = fields.Float(allow_none=True)
    zones = fields.List(fields.Dict(), load_default=[])


class AdminCountrySchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String(required=True)
    code = fields.String(required=True)
    phone_code = fields.String()
    is_active = fields.Boolean()
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class AdminProvinceSchema(Schema):
    id = fields.String(dump_only=True)
    country_id = fields.String(required=True)
    name = fields.String(required=True)
    code = fields.String()
    is_active = fields.Boolean()
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class AdminShippingZoneSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    states = fields.List(fields.String(validate=validate.Length(max=100)), load_default=list)
    zip_prefixes = fields.List(fields.String(validate=validate.Length(max=20)), load_default=list)
    extra_cost = fields.Float(load_default=0, validate=validate.Range(min=0))
