# PetShop Marketplace

Marketplace especializado en mascotas. Arquitectura modular con Flask + React + PostgreSQL + Redis, desplegable en Azure Kubernetes Service (AKS).

## Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Flask, SQLAlchemy, Alembic, JWT, Marshmallow, Celery |
| **Frontend** | React 19, TypeScript, Vite, TailwindCSS v4, Redux Toolkit, React Query |
| **Database** | PostgreSQL 16 |
| **Cache/Queue** | Redis 7 |
| **Storage** | Azure Blob Storage |
| **Deploy** | Docker, Kubernetes (AKS), Helm |

## Project Structure

```
petshop/
├── backend/
│   ├── app/
│   │   ├── auth/          # Authentication & JWT
│   │   ├── users/         # User profiles & addresses
│   │   ├── sellers/       # Seller management
│   │   ├── stores/        # Store management
│   │   ├── products/      # Product catalog & categories
│   │   ├── inventory/     # Stock management
│   │   ├── carts/         # Shopping cart
│   │   ├── orders/        # Order processing
│   │   ├── payments/      # Payment providers (MercadoPago, Stripe)
│   │   ├── shipping/      # Shipping adapters (OCA, Andreani, Correo Argentino)
│   │   ├── promotions/    # Promotions & coupons
│   │   ├── reviews/       # Product reviews
│   │   ├── questions/     # Product Q&A
│   │   ├── notifications/ # User notifications
│   │   ├── chat/          # Buyer-seller messaging
│   │   └── shared/        # Base models, errors, pagination, decorators
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/           # API client & endpoints
│   │   ├── components/    # UI components & layout
│   │   ├── pages/         # Route pages
│   │   ├── store/         # Redux store & slices
│   │   ├── types/         # TypeScript interfaces
│   │   └── utils/         # Utility functions
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml
```

## Quick Start

### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 16
- Redis 7

### With Docker Compose

```bash
docker-compose up -d
```

- **Frontend**: http://localhost
- **API**: http://localhost:5000/api/v1
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379

### Local Development

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
flask db upgrade
flask run
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## API Modules

| Module | Prefix | Description |
|--------|--------|-------------|
| Auth | `/api/v1/auth` | Register, login, refresh, change password |
| Users | `/api/v1/users` | Profile, addresses |
| Sellers | `/api/v1/sellers` | Seller applications, management |
| Stores | `/api/v1/stores` | Store CRUD |
| Products | `/api/v1/products` | Catalog, categories, variants |
| Inventory | `/api/v1/inventory` | Stock levels, reservations |
| Carts | `/api/v1/carts` | Cart items management |
| Orders | `/api/v1/orders` | Order creation, tracking |
| Payments | `/api/v1/payments` | Payment processing, webhooks |
| Shipping | `/api/v1/shipping` | Quotes, shipment creation, tracking |
| Promotions | `/api/v1/promotions` | Promotions & coupons |
| Reviews | `/api/v1/reviews` | Product reviews & ratings |
| Questions | `/api/v1/questions` | Product Q&A |
| Notifications | `/api/v1/notifications` | User notifications |
| Chat | `/api/v1/chat` | Buyer-seller conversations |

## Testing

```bash
cd backend
pytest
```

## Architecture Decisions

- **Modular Monolith**: Domain-driven modules ready for microservice extraction
- **Provider Pattern (Payments)**: Abstract interface for MercadoPago, Stripe, future providers
- **Adapter Pattern (Shipping)**: Pluggable integrations for OCA, Andreani, Correo Argentino
- **RBAC**: Role-based access control (customer, seller, admin)
- **JWT**: Access + Refresh token strategy with automatic refresh on the frontend
