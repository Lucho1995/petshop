"""
Seed script - Carga datos de ejemplo en la base de datos.
Ejecutar: docker compose exec api python seed.py
"""
import os
import random
import sys
from decimal import Decimal

from app import create_app
from app.extensions import db
from app.auth.models import User, Role, Address
from app.sellers.models import Seller
from app.stores.models import Store
from app.products.models import Product, ProductVariant, ProductImage, Category
from app.inventory.models import Inventory
from app.orders.models import Order, OrderItem
from app.reviews.models import Review
from app.checkout.models import PaymentMethod, ShippingMethod
from app.appointments.models import Veterinarian, VetSchedule

# Demo data includes admin@petshop.com / admin123: never load it into production.
if os.getenv("FLASK_ENV") == "production" and "--i-know-this-is-production" not in sys.argv:
    sys.exit("seed.py loads demo users with known passwords. Refusing to run with FLASK_ENV=production. "
             "Create the first admin with: flask create-admin --email <email>")

app = create_app("development")


def seed():
    with app.app_context():
        print("🌱 Seeding database...")

        # --- Roles ---
        roles = {}
        for name in ["customer", "seller", "admin"]:
            role = Role.query.filter_by(name=name).first()
            if not role:
                role = Role(name=name)
                db.session.add(role)
            roles[name] = role
        db.session.commit()
        print("  ✓ Roles")

        # --- Admin user ---
        admin = User.query.filter_by(email="admin@petshop.com").first()
        if not admin:
            admin = User(
                email="admin@petshop.com",
                first_name="Admin",
                last_name="PetShop",
                role_id=roles["admin"].id,
                is_active=True,
                is_verified=True,
            )
            admin.set_password("admin123")
            db.session.add(admin)
        db.session.commit()
        print("  ✓ Admin user")

        # --- Customers ---
        customers_data = [
            ("maria.garcia@email.com", "María", "García", "1155551001"),
            ("juan.martinez@email.com", "Juan", "Martínez", "1155551002"),
            ("carolina.lopez@email.com", "Carolina", "López", "1155551003"),
            ("pedro.sanchez@email.com", "Pedro", "Sánchez", "1155551004"),
            ("laura.fernandez@email.com", "Laura", "Fernández", "1155551005"),
            ("diego.rodriguez@email.com", "Diego", "Rodríguez", "1155551006"),
            ("ana.gonzalez@email.com", "Ana", "González", "1155551007"),
            ("martin.perez@email.com", "Martín", "Pérez", "1155551008"),
            ("valeria.diaz@email.com", "Valeria", "Díaz", "1155551009"),
            ("nicolas.romero@email.com", "Nicolás", "Romero", "1155551010"),
        ]

        customers = []
        for email, first, last, phone in customers_data:
            user = User.query.filter_by(email=email).first()
            if not user:
                user = User(
                    email=email,
                    first_name=first,
                    last_name=last,
                    phone=phone,
                    role_id=roles["customer"].id,
                    is_active=True,
                    is_verified=True,
                )
                user.set_password("password123")
                db.session.add(user)
            customers.append(user)
        db.session.commit()
        print("  ✓ 10 Customers")

        # --- Addresses ---
        addresses_data = [
            ("Av. Corrientes", "1234", "CABA", "Buenos Aires", "C1043AAZ"),
            ("Av. Santa Fe", "2500", "CABA", "Buenos Aires", "C1425BGN"),
            ("Calle San Martín", "890", "Rosario", "Santa Fe", "S2000CMJ"),
            ("Av. Colón", "450", "Córdoba", "Córdoba", "X5000EPH"),
            ("Calle Mitre", "1100", "La Plata", "Buenos Aires", "B1900ATN"),
        ]

        for i, customer in enumerate(customers[:5]):
            street, number, city, state, zipcode = addresses_data[i]
            if not Address.query.filter_by(user_id=customer.id).first():
                addr = Address(
                    user_id=customer.id,
                    label="casa",
                    street=street,
                    number=number,
                    city=city,
                    state=state,
                    zip_code=zipcode,
                    is_default=True,
                )
                db.session.add(addr)
        db.session.commit()
        print("  ✓ Addresses")

        # --- Sellers ---
        sellers_data = [
            ("carlos.vendedor@email.com", "Carlos", "Ruiz", "1155552001", "PetWorld Argentina SRL", "30-71234567-8"),
            ("lucia.vendedora@email.com", "Lucía", "Morales", "1155552002", "Mascotas Felices SA", "30-72345678-9"),
            ("roberto.vendedor@email.com", "Roberto", "Alvarez", "1155552003", "Animal House SA", "30-73456789-0"),
        ]

        sellers = []
        for email, first, last, phone, business, tax_id in sellers_data:
            user = User.query.filter_by(email=email).first()
            if not user:
                user = User(
                    email=email,
                    first_name=first,
                    last_name=last,
                    phone=phone,
                    role_id=roles["seller"].id,
                    is_active=True,
                    is_verified=True,
                )
                user.set_password("seller123")
                db.session.add(user)
                db.session.flush()

            seller = Seller.query.filter_by(user_id=user.id).first()
            if not seller:
                seller = Seller(
                    user_id=user.id,
                    business_name=business,
                    tax_id=tax_id,
                    is_approved=True,
                    rating=round(random.uniform(4.0, 5.0), 1),
                    total_sales=random.randint(50, 500),
                )
                db.session.add(seller)
            sellers.append(seller)
        db.session.commit()
        print("  ✓ 3 Sellers")

        # --- Stores ---
        # (name, slug, description, shipping origin: postal code, province, city, physical store address)
        stores_data = [
            ("PetWorld", "petworld", "Tu tienda de mascotas online #1 en Argentina",
             "1425", "Ciudad Autónoma de Buenos Aires", "CABA", "Av. Santa Fe 3253, CABA"),
            ("Mascotas Felices", "mascotas-felices", "Todo para el bienestar de tu mascota",
             "5000", "Córdoba", "Córdoba", None),
            ("Animal House", "animal-house", "Productos premium para animales de compañía",
             "2000", "Santa Fe", "Rosario", None),
        ]

        stores = []
        for i, (name, slug, desc, postal, province, city, address) in enumerate(stores_data):
            store = Store.query.filter_by(slug=slug).first()
            if not store:
                store = Store(
                    seller_id=sellers[i].id,
                    name=name,
                    slug=slug,
                    description=desc,
                    is_active=True,
                    postal_code=postal,
                    province=province,
                    city=city,
                    has_physical_store=address is not None,
                    address=address,
                )
                db.session.add(store)
            stores.append(store)
        db.session.commit()
        print("  ✓ 3 Stores")

        # --- Categories ---
        categories_data = [
            ("Alimentos", "alimentos", "Alimentos para mascotas"),
            ("Juguetes", "juguetes", "Juguetes y entretenimiento"),
            ("Higiene", "higiene", "Productos de higiene y cuidado"),
            ("Accesorios", "accesorios", "Collares, correas y más"),
            ("Salud", "salud", "Suplementos y productos de salud"),
            ("Camas y Cuchas", "camas-cuchas", "Camas, cuchas y mantas"),
            ("Transportadoras", "transportadoras", "Transportadoras y bolsos"),
            ("Ropa", "ropa", "Ropa y abrigos para mascotas"),
        ]

        categories = {}
        for name, slug, desc in categories_data:
            cat = Category.query.filter_by(slug=slug).first()
            if not cat:
                cat = Category(name=name, slug=slug, description=desc)
                db.session.add(cat)
            categories[slug] = cat
        db.session.commit()
        print("  ✓ 8 Categories")

        # --- Products ---
        products_data = [
            # Store 0: PetWorld
            {
                "store_idx": 0,
                "name": "Royal Canin Medium Adult 15kg",
                "slug": "royal-canin-medium-adult-15kg",
                "description": "Alimento balanceado premium para perros adultos de raza mediana. Formulado para mantener el peso ideal y una digestión óptima.",
                "base_price": Decimal("45990.00"),
                "pet_type": "dog",
                "brand": "Royal Canin",
                "weight": 15.0,
                "is_featured": True,
                "categories": ["alimentos"],
                "image": "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600",
                "variants": [
                    ("RC-MED-15", "Bolsa 15kg", Decimal("45990.00"), {"size": "15kg"}),
                    ("RC-MED-7", "Bolsa 7.5kg", Decimal("27990.00"), {"size": "7.5kg"}),
                    ("RC-MED-3", "Bolsa 3kg", Decimal("14990.00"), {"size": "3kg"}),
                ],
            },
            {
                "store_idx": 0,
                "name": "Whiskas Gatitos Pollo 10kg",
                "slug": "whiskas-gatitos-pollo-10kg",
                "description": "Alimento para gatitos hasta 12 meses con sabor a pollo. Rico en proteínas para el crecimiento saludable.",
                "base_price": Decimal("28990.00"),
                "pet_type": "cat",
                "brand": "Whiskas",
                "weight": 10.0,
                "is_featured": True,
                "categories": ["alimentos"],
                "image": "https://images.unsplash.com/photo-1574158622682-e40e69881006?w=600",
                "variants": [
                    ("WH-GAT-10", "Bolsa 10kg", Decimal("28990.00"), {"size": "10kg"}),
                    ("WH-GAT-3", "Bolsa 3kg", Decimal("11990.00"), {"size": "3kg"}),
                ],
            },
            {
                "store_idx": 0,
                "name": "Collar Antiparasitario Seresto Perros",
                "slug": "collar-seresto-perros",
                "description": "Collar antiparasitario de larga duración. Protege contra pulgas y garrapatas por 8 meses.",
                "base_price": Decimal("32500.00"),
                "pet_type": "dog",
                "brand": "Seresto",
                "weight": 0.1,
                "is_featured": False,
                "categories": ["salud", "accesorios"],
                "image": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=600",
                "variants": [
                    ("SER-PEQ", "Perros pequeños (<8kg)", Decimal("32500.00"), {"size": "small"}),
                    ("SER-GRA", "Perros grandes (>8kg)", Decimal("38900.00"), {"size": "large"}),
                ],
            },
            {
                "store_idx": 0,
                "name": "Kong Classic Rojo Large",
                "slug": "kong-classic-rojo-large",
                "description": "Juguete rellenable KONG Classic. Ideal para perros con mandíbulas fuertes. Estimula mentalmente y reduce la ansiedad.",
                "base_price": Decimal("15900.00"),
                "pet_type": "dog",
                "brand": "KONG",
                "weight": 0.3,
                "is_featured": True,
                "categories": ["juguetes"],
                "image": "https://images.unsplash.com/photo-1535930749574-1399327ce78f?w=600",
                "variants": [
                    ("KONG-S", "Small", Decimal("11900.00"), {"size": "S"}),
                    ("KONG-M", "Medium", Decimal("13900.00"), {"size": "M"}),
                    ("KONG-L", "Large", Decimal("15900.00"), {"size": "L"}),
                    ("KONG-XL", "X-Large", Decimal("18900.00"), {"size": "XL"}),
                ],
            },
            # Store 1: Mascotas Felices
            {
                "store_idx": 1,
                "name": "Purina Pro Plan Adult Dog 15kg",
                "slug": "purina-proplan-adult-15kg",
                "description": "Alimento super premium con OptiPower para perros adultos activos. Con pollo como ingrediente principal.",
                "base_price": Decimal("52990.00"),
                "pet_type": "dog",
                "brand": "Purina Pro Plan",
                "weight": 15.0,
                "is_featured": True,
                "categories": ["alimentos"],
                "image": "https://images.unsplash.com/photo-1568640347023-a616a30bc3bd?w=600",
                "variants": [
                    ("PP-ADU-15", "Bolsa 15kg", Decimal("52990.00"), {"size": "15kg"}),
                    ("PP-ADU-7", "Bolsa 7.5kg", Decimal("31990.00"), {"size": "7.5kg"}),
                ],
            },
            {
                "store_idx": 1,
                "name": "Cama Ortopédica Premium Large",
                "slug": "cama-ortopedica-premium-large",
                "description": "Cama ortopédica con memory foam para perros grandes. Alivia articulaciones y mejora el descanso. Funda lavable.",
                "base_price": Decimal("34900.00"),
                "pet_type": "dog",
                "brand": "PetComfort",
                "weight": 3.0,
                "is_featured": True,
                "categories": ["camas-cuchas"],
                "image": "https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=600",
                "variants": [
                    ("CAMA-M", "Medium (60x50cm)", Decimal("24900.00"), {"size": "M"}),
                    ("CAMA-L", "Large (80x60cm)", Decimal("34900.00"), {"size": "L"}),
                    ("CAMA-XL", "X-Large (100x80cm)", Decimal("44900.00"), {"size": "XL"}),
                ],
            },
            {
                "store_idx": 1,
                "name": "Rascador Torre Gatos 120cm",
                "slug": "rascador-torre-gatos-120cm",
                "description": "Torre rascador multinivel con plataformas, cueva y juguetes colgantes. Estructura estable con sisal natural.",
                "base_price": Decimal("42900.00"),
                "pet_type": "cat",
                "brand": "CatLife",
                "weight": 8.0,
                "is_featured": False,
                "categories": ["juguetes", "accesorios"],
                "image": "https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600",
                "variants": [
                    ("RASC-80", "80cm (2 niveles)", Decimal("28900.00"), {"height": "80cm"}),
                    ("RASC-120", "120cm (4 niveles)", Decimal("42900.00"), {"height": "120cm"}),
                ],
            },
            {
                "store_idx": 1,
                "name": "Shampoo Oatmeal Piel Sensible 500ml",
                "slug": "shampoo-oatmeal-piel-sensible",
                "description": "Shampoo hipoalergénico con avena coloidal para perros con piel sensible. Sin parabenos ni sulfatos.",
                "base_price": Decimal("8900.00"),
                "pet_type": "dog",
                "brand": "NaturPet",
                "weight": 0.5,
                "is_featured": False,
                "categories": ["higiene"],
                "image": None,  # no suitable photo yet; the UI shows a placeholder
                "variants": [
                    ("SHAM-250", "250ml", Decimal("5900.00"), {"size": "250ml"}),
                    ("SHAM-500", "500ml", Decimal("8900.00"), {"size": "500ml"}),
                    ("SHAM-1000", "1000ml", Decimal("14900.00"), {"size": "1000ml"}),
                ],
            },
            # Store 2: Animal House
            {
                "store_idx": 2,
                "name": "Transportadora Rígida IATA Large",
                "slug": "transportadora-rigida-iata-large",
                "description": "Transportadora homologada IATA para viajes en avión. Con puerta metálica, ventilación lateral y bebedero incluido.",
                "base_price": Decimal("38900.00"),
                "pet_type": "dog",
                "brand": "TravelPet",
                "weight": 4.5,
                "is_featured": False,
                "categories": ["transportadoras"],
                "image": None,  # previous photo showed another store's brand
                "variants": [
                    ("TRANS-S", "Small (hasta 5kg)", Decimal("22900.00"), {"size": "S"}),
                    ("TRANS-M", "Medium (hasta 10kg)", Decimal("29900.00"), {"size": "M"}),
                    ("TRANS-L", "Large (hasta 20kg)", Decimal("38900.00"), {"size": "L"}),
                ],
            },
            {
                "store_idx": 2,
                "name": "Arnés Antitirones Acolchado",
                "slug": "arnes-antitirones-acolchado",
                "description": "Arnés de paseo antitirones con acolchado en pecho. Diseño ergonómico que no lastima. Reflectante para paseos nocturnos.",
                "base_price": Decimal("12900.00"),
                "pet_type": "dog",
                "brand": "WalkPro",
                "weight": 0.2,
                "is_featured": True,
                "categories": ["accesorios"],
                "image": "https://images.unsplash.com/photo-1601758174114-e711c0cbaa69?w=600",
                "variants": [
                    ("ARN-S", "Small (30-40cm)", Decimal("10900.00"), {"size": "S"}),
                    ("ARN-M", "Medium (40-55cm)", Decimal("12900.00"), {"size": "M"}),
                    ("ARN-L", "Large (55-75cm)", Decimal("14900.00"), {"size": "L"}),
                    ("ARN-XL", "X-Large (75-95cm)", Decimal("16900.00"), {"size": "XL"}),
                ],
            },
            {
                "store_idx": 2,
                "name": "Comedero Automático WiFi 4L",
                "slug": "comedero-automatico-wifi-4l",
                "description": "Comedero automático programable con control WiFi desde el celular. Capacidad 4L, hasta 10 porciones diarias. Cámara integrada.",
                "base_price": Decimal("54900.00"),
                "pet_type": "dog",
                "brand": "SmartPet",
                "weight": 2.0,
                "is_featured": True,
                "categories": ["accesorios"],
                "image": "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600",
                "variants": [
                    ("COM-2L", "2 Litros (sin cámara)", Decimal("34900.00"), {"capacity": "2L"}),
                    ("COM-4L", "4 Litros (con cámara)", Decimal("54900.00"), {"capacity": "4L"}),
                ],
            },
            {
                "store_idx": 2,
                "name": "Abrigo Impermeable Perros",
                "slug": "abrigo-impermeable-perros",
                "description": "Abrigo impermeable con interior de polar. Cierre ajustable en panza y cuello. Ideal para días de lluvia y frío.",
                "base_price": Decimal("9900.00"),
                "pet_type": "dog",
                "brand": "PetFashion",
                "weight": 0.3,
                "is_featured": False,
                "categories": ["ropa"],
                "image": "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=600",
                "variants": [
                    ("ABR-S", "Small (25cm)", Decimal("7900.00"), {"size": "S"}),
                    ("ABR-M", "Medium (35cm)", Decimal("9900.00"), {"size": "M"}),
                    ("ABR-L", "Large (45cm)", Decimal("11900.00"), {"size": "L"}),
                    ("ABR-XL", "X-Large (55cm)", Decimal("13900.00"), {"size": "XL"}),
                ],
            },
        ]

        products = []
        for pdata in products_data:
            product = Product.query.filter_by(slug=pdata["slug"]).first()
            if not product:
                product = Product(
                    store_id=stores[pdata["store_idx"]].id,
                    name=pdata["name"],
                    slug=pdata["slug"],
                    description=pdata["description"],
                    base_price=pdata["base_price"],
                    pet_type=pdata["pet_type"],
                    brand=pdata["brand"],
                    weight=pdata["weight"],
                    is_active=True,
                    is_featured=pdata["is_featured"],
                )
                product.categories = [categories[c] for c in pdata["categories"]]
                db.session.add(product)
                db.session.flush()

                # Image
                if pdata.get("image"):
                    img = ProductImage(
                        product_id=product.id,
                        url=pdata["image"],
                        alt_text=pdata["name"],
                        sort_order=0,
                        is_primary=True,
                    )
                    db.session.add(img)

                # Variants + Inventory
                for sku, vname, price, attrs in pdata["variants"]:
                    variant = ProductVariant(
                        product_id=product.id,
                        sku=sku,
                        name=vname,
                        price=price,
                        attributes=attrs,
                        is_active=True,
                    )
                    db.session.add(variant)
                    db.session.flush()

                    inv = Inventory(
                        variant_id=variant.id,
                        quantity=random.randint(20, 200),
                        reserved=0,
                        low_stock_threshold=5,
                    )
                    db.session.add(inv)

            products.append(product)
        db.session.commit()
        print(f"  ✓ {len(products_data)} Products with variants & inventory")

        # --- Orders ---
        statuses = ["pending", "confirmed", "processing", "shipped", "delivered"]
        orders_created = 0

        if Order.query.count() == 0:
            for i in range(15):
                customer = random.choice(customers)
                address = Address.query.filter_by(user_id=customer.id).first()
                if not address:
                    address = Address.query.first()

                product = random.choice(products)
                variant = product.variants.first()
                if not variant:
                    continue

                qty = random.randint(1, 3)
                subtotal = variant.price * qty
                tax = subtotal * Decimal("0.21")
                shipping = Decimal("2500.00")
                total = subtotal + tax + shipping

                order = Order(
                    user_id=customer.id,
                    order_number=f"PS-{random.randint(1000000000, 9999999999)}",
                    status=random.choice(statuses),
                    subtotal=subtotal,
                    tax_amount=tax,
                    shipping_cost=shipping,
                    discount_amount=Decimal("0"),
                    total=total,
                    shipping_address_id=address.id if address else None,
                )
                db.session.add(order)
                db.session.flush()

                item = OrderItem(
                    order_id=order.id,
                    variant_id=variant.id,
                    product_name=product.name,
                    variant_name=variant.name,
                    sku=variant.sku,
                    unit_price=variant.price,
                    quantity=qty,
                    subtotal=subtotal,
                )
                db.session.add(item)
                orders_created += 1

            db.session.commit()
            print(f"  ✓ {orders_created} Orders")

        # --- Reviews ---
        reviews_created = 0
        if Review.query.count() == 0:
            for product in products[:8]:
                num_reviews = random.randint(2, 5)
                reviewers = random.sample(customers, min(num_reviews, len(customers)))
                for reviewer in reviewers:
                    review = Review(
                        user_id=reviewer.id,
                        product_id=product.id,
                        rating=random.randint(3, 5),
                        title=random.choice([
                            "Excelente producto",
                            "Muy bueno",
                            "Mi mascota lo ama",
                            "Buena relación calidad-precio",
                            "Lo recomiendo",
                            "Superó mis expectativas",
                        ]),
                        comment=random.choice([
                            "Lo compré para mi perro y le encantó. Calidad premium.",
                            "Muy buen producto. Envío rápido y bien embalado.",
                            "Es exactamente lo que esperaba. Mi gato está feliz.",
                            "Excelente calidad. Ya es la segunda vez que lo compro.",
                            "Bueno pero un poco caro. Igualmente lo volvería a comprar.",
                            "Mi mascota se adaptó enseguida. Muy contento con la compra.",
                        ]),
                        is_verified_purchase=True,
                    )
                    db.session.add(review)
                    reviews_created += 1
            db.session.commit()
            print(f"  ✓ {reviews_created} Reviews")

        # --- Payment Methods ---
        payment_methods_data = [
            {
                "code": "mercadopago_card",
                "name": "Tarjeta de crédito (MercadoPago)",
                "description": "Visa, Mastercard, AMEX. Hasta 12 cuotas.",
                "provider": "mercadopago",
                "sort_order": 1,
                "surcharge_percent": Decimal("0"),
                "installments_available": [1, 3, 6, 12],
            },
            {
                "code": "mercadopago_debit",
                "name": "Tarjeta de débito",
                "description": "Pago directo con débito vía MercadoPago.",
                "provider": "mercadopago",
                "sort_order": 2,
                "surcharge_percent": Decimal("0"),
                "installments_available": [1],
            },
            {
                "code": "transfer",
                "name": "Transferencia bancaria",
                "description": "Transferencia o CBU/CVU. 10% de descuento.",
                "provider": "manual",
                "sort_order": 3,
                "surcharge_percent": Decimal("0"),
                "installments_available": [1],
            },
            {
                "code": "cash_on_delivery",
                "name": "Pago contra entrega",
                "description": "Pagás en efectivo al recibir el paquete.",
                "provider": "manual",
                "sort_order": 4,
                "surcharge_percent": Decimal("5.00"),
                "installments_available": [1],
            },
        ]

        for pm_data in payment_methods_data:
            pm = PaymentMethod.query.filter_by(code=pm_data["code"]).first()
            if not pm:
                pm = PaymentMethod(**pm_data)
                db.session.add(pm)
        db.session.commit()
        print(f"  ✓ {len(payment_methods_data)} Payment Methods")

        # --- Shipping Methods ---
        # Carrier methods quote live once a connection (Admin > Integraciones) is
        # attached; until then they charge their estimated price + zone surcharges.
        surcharges = [
            {"name": "Patagonia", "states": ["Chubut", "Santa Cruz", "Tierra del Fuego", "Río Negro", "Neuquén"],
             "zip_prefixes": [], "extra_cost": 1800},
            {"name": "Norte", "states": ["Jujuy", "Salta", "Formosa", "Chaco", "Misiones"], "zip_prefixes": [], "extra_cost": 1200},
        ]
        shipping_methods_data = [
            {"code": "standard", "name": "Correo Argentino a domicilio", "carrier": "correo_argentino",
             "provider": "correo_argentino", "delivery_type": "home", "sort_order": 1, "base_cost": Decimal("2800"),
             "free_shipping_threshold": None, "estimated_days_min": 3, "estimated_days_max": 6, "zones": surcharges},
            {"code": "express", "name": "Andreani a domicilio", "carrier": "andreani", "provider": "andreani",
             "delivery_type": "home", "sort_order": 2, "base_cost": Decimal("4200"), "round_to": 100,
             "estimated_days_min": 2, "estimated_days_max": 4, "zones": surcharges},
            {"code": "andreani_branch", "name": "Andreani a sucursal", "carrier": "andreani", "provider": "andreani",
             "delivery_type": "branch", "sort_order": 3, "base_cost": Decimal("3100"),
             "estimated_days_min": 2, "estimated_days_max": 4, "zones": surcharges},
            {"code": "same_day", "name": "Moto en el día (CABA y GBA)", "description": "Pedidos antes de las 12 hs.",
             "carrier": "own", "provider": "flat_rate", "delivery_type": "home", "sort_order": 4,
             "base_cost": Decimal("3500"), "estimated_days_min": 0, "estimated_days_max": 1, "zones_only": True,
             "zones": [{"name": "CABA", "states": ["Ciudad Autónoma de Buenos Aires"], "zip_prefixes": [], "extra_cost": 0},
                       {"name": "GBA", "states": [], "zip_prefixes": ["16", "17", "18", "19"], "extra_cost": 1500}]},
            {"code": "pickup", "name": "Retiro en la tienda", "carrier": "own", "provider": "store_pickup",
             "delivery_type": "store", "sort_order": 5, "base_cost": Decimal("0"),
             "estimated_days_min": 1, "estimated_days_max": 2},
        ]

        methods = {}
        for sm_data in shipping_methods_data:
            sm = ShippingMethod.query.filter_by(code=sm_data["code"]).first()
            if not sm:
                sm = ShippingMethod(**sm_data)
                db.session.add(sm)
            methods[sm_data["code"]] = sm
        db.session.flush()

        # Which methods each store works with (e.g. Animal House only ships with Andreani)
        from app.checkout.models import StoreShippingMethod

        store_methods = {
            "petworld": ["express", "andreani_branch", "standard", "same_day", "pickup"],
            "mascotas-felices": ["express", "standard"],
            "animal-house": ["express"],
        }
        for store in stores:
            if StoreShippingMethod.query.filter_by(store_id=store.id).first():
                continue
            for code in store_methods.get(store.slug, []):
                db.session.add(StoreShippingMethod(store_id=store.id, shipping_method_id=methods[code].id))
        db.session.commit()
        print(f"  ✓ {len(shipping_methods_data)} Shipping Methods (per-store availability)")

        # --- Veterinarians and weekly schedules (clinic local time) ---
        from datetime import time

        vets_data = [
            {
                "first_name": "Lucía", "last_name": "Benítez", "license_number": "MV-10234",
                "specialty": "Clínica general",
                "bio": "Medicina preventiva, vacunación y controles de rutina para perros y gatos.",
                # Mon-Fri 09:00-13:00
                "blocks": [(d, time(9), time(13)) for d in range(5)],
            },
            {
                "first_name": "Martín", "last_name": "Acosta", "license_number": "MV-11872",
                "specialty": "Dermatología",
                "bio": "Alergias, problemas de piel y pelaje. Atiende perros, gatos y conejos.",
                # Mon, Wed, Fri 14:00-19:00
                "blocks": [(d, time(14), time(19)) for d in (0, 2, 4)],
            },
            {
                "first_name": "Sofía", "last_name": "Herrera", "license_number": "MV-12590",
                "specialty": "Animales exóticos",
                "bio": "Aves, reptiles, roedores y peces. Turnos los martes, jueves y sábados.",
                # Tue/Thu 10:00-13:00 and 15:00-18:00, Sat 09:00-12:00
                "blocks": [(d, time(10), time(13)) for d in (1, 3)]
                + [(d, time(15), time(18)) for d in (1, 3)]
                + [(5, time(9), time(12))],
            },
        ]
        for vd in vets_data:
            if Veterinarian.query.filter_by(license_number=vd["license_number"]).first():
                continue
            blocks = vd.pop("blocks")
            vet = Veterinarian(**vd, slot_minutes=60, is_active=True)
            vet.schedules = [VetSchedule(weekday=d, start_time=s, end_time=e) for d, s, e in blocks]
            db.session.add(vet)
        db.session.commit()
        print(f"  ✓ {len(vets_data)} Veterinarians")

        # --- Promotions & coupons (examples of every kind) ---
        from datetime import datetime, timedelta, timezone
        from app.promotions.models import Promotion, Coupon

        now = datetime.now(timezone.utc)
        window = {"start_date": now - timedelta(days=1), "end_date": now + timedelta(days=60), "is_active": True}
        promos = [
            ({"name": "3x2 en juguetes", "discount_type": "buy_x_pay_y", "buy_quantity": 3, "pay_quantity": 2,
              "applies_to": "categories", "target_ids": [categories["juguetes"].id],
              "description": "Llevá 3 juguetes y pagá 2: el de menor precio es gratis."}, None),
            ({"name": "2da unidad al 50% en alimentos", "discount_type": "nth_unit", "buy_quantity": 2,
              "discount_value": Decimal("50"), "same_product_only": True,
              "applies_to": "categories", "target_ids": [categories["alimentos"].id]}, None),
            ({"name": "Más llevás, más ahorrás", "discount_type": "volume", "stackable": True,
              "tiers": [{"min_quantity": 5, "percent": 5}, {"min_quantity": 10, "percent": 10}]}, None),
            ({"name": "Envío gratis superando $60.000", "discount_type": "free_shipping",
              "min_purchase": Decimal("60000")}, None),
            ({"name": "Bienvenida 10%", "discount_type": "percentage", "discount_value": Decimal("10"),
              "first_purchase_only": True, "max_discount": Decimal("15000"), "requires_coupon": True,
              "description": "Para tu primera compra."}, ("BIENVENIDA10", True)),
            ({"name": "$5.000 OFF en compras desde $40.000", "discount_type": "fixed",
              "discount_value": Decimal("5000"), "min_purchase": Decimal("40000"), "requires_coupon": True},
             ("PETS5000", True)),
        ]
        for data, coupon in promos:
            if Promotion.query.filter_by(name=data["name"]).first():
                continue
            promo = Promotion(**window, **data)
            db.session.add(promo)
            db.session.flush()
            if coupon:
                db.session.add(Coupon(code=coupon[0], promotion_id=promo.id, is_public=coupon[1], per_user_limit=1))
        db.session.commit()
        print(f"  ✓ {len(promos)} Promotions")

        print("\n✅ Seed completado!")
        print("   - Admin: admin@petshop.com / admin123")
        print("   - Sellers: carlos.vendedor@email.com / seller123")
        print("   - Customers: maria.garcia@email.com / password123")


if __name__ == "__main__":
    seed()
