# PetShop Marketplace

Marketplace especializado en mascotas. Arquitectura modular con Flask + React + PostgreSQL + Redis, desplegable en AWS (EKS).

## Documentación

| Documento | Contenido |
|---|---|
| [docs/FUNCIONALIDADES.md](docs/FUNCIONALIDADES.md) | Todo lo que hace hoy la tienda, el admin y los turnos |
| [docs/PENDIENTES.md](docs/PENDIENTES.md) | Revisión de errores y seguridad, y pendientes priorizados |
| [docs/PLAN-MASCOTAS.md](docs/PLAN-MASCOTAS.md) | Plan del módulo "Mis mascotas" |
| [docs/DEPLOY-AWS.md](docs/DEPLOY-AWS.md) | Instructivo para publicar en AWS |
| [docs/ARQUITECTURA-PAGOS-ENVIOS.md](docs/ARQUITECTURA-PAGOS-ENVIOS.md) | Propuesta para integrar pagos y envíos reales |
| [docs/payments/](docs/payments/README.md) | Pagos: arquitectura, Stripe, MercadoPago |

## Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Flask, SQLAlchemy, Alembic, JWT, Marshmallow, Celery |
| **Frontend** | React 19, TypeScript, Vite, TailwindCSS v4, Redux Toolkit, React Query |
| **Database** | PostgreSQL 16 |
| **Cache/Queue** | Redis 7 |
| **Storage** | AWS S3 |
| **Cloud** | AWS (S3, SNS/SQS, Secrets Manager, EKS) |
| **Deploy** | Docker, Kubernetes (EKS), Helm |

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
| Appointments | `/api/v1/appointments` | Vet professionals, availability, booking, cancel/reschedule, clinic agenda |

## Testing

```bash
cd backend
pytest
```

## CI/CD

### Pipelines (GitHub Actions)

| Workflow | Trigger | Description |
|----------|---------|-------------|
| `ci.yml` | PRs y push a `main` | Tests del backend (pytest + Postgres/Redis), lint y build del frontend, build de imágenes Docker |
| `deploy.yml` | Push a `main` / manual | Build y push de imágenes a ECR, deploy con Helm a EKS, migraciones automáticas |

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `AWS_DEPLOY_ROLE_ARN` | ARN del rol IAM para OIDC (permisos: ECR push, EKS describe) |
| `APP_SECRET_KEY` | Flask `SECRET_KEY` de producción |
| `APP_JWT_SECRET_KEY` | JWT secret de producción |
| `APP_RECAPTCHA_SECRET_KEY` | Secret key de reCAPTCHA v3 (obligatoria en producción) |
| `APP_DATABASE_URL` | URL de PostgreSQL (RDS) |
| `APP_REDIS_URL` | URL de Redis (ElastiCache) |
| `APP_CELERY_BROKER_URL` | Broker de Celery |
| `APP_CELERY_RESULT_BACKEND` | Result backend de Celery |
| `STRIPE_SECRET_KEY` | Stripe secret key (test/live) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook endpoint secret |

### Required GitHub Variables

| Variable | Description |
|----------|-------------|
| `RECAPTCHA_SITE_KEY` | Site key pública de reCAPTCHA v3, se embebe en el build del frontend |

## Payment Providers

### Stripe

The app uses **Stripe Checkout Sessions** for payment processing.

**1. Configure environment variables:**

```bash
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

**2. Register Stripe as a payment method** in the admin panel (`/admin/payment-methods`):
- **Code**: `stripe`
- **Name**: `Tarjeta de crédito / débito`
- **Provider**: `stripe`
- Make sure it is **Active**

**3. Webhook endpoint:**

Stripe sends event notifications to:
```
POST /api/v1/payments/webhooks/stripe
```

Required events to listen for:
- `checkout.session.completed` — confirms successful payment
- `checkout.session.async_payment_failed` — payment failed
- `checkout.session.expired` — session expired

**4. Frontend flow:**
1. User selects Stripe at checkout
2. Order is created via `POST /api/v1/checkout/complete`
3. Frontend calls `POST /api/v1/payments/` with `{ provider: "stripe", order_id, return_url }`
4. User is redirected to Stripe Checkout via `redirect_url`
5. After payment, Stripe redirects back to `return_url` (`/payment-result`)
6. Webhook updates order status asynchronously

### AWS Prerequisites

1. **ECR**: repositorios `petshop-api`, `petshop-worker`, `petshop-frontend`
2. **EKS**: cluster `petshop` con AWS Load Balancer Controller instalado
3. **IAM OIDC**: identity provider de GitHub Actions + rol con trust policy al repo, mapeado en el `aws-auth`/access entries del cluster
4. **RDS PostgreSQL 16** y **ElastiCache Redis 7** accesibles desde el cluster

### Helm Chart

El chart vive en `helm/petshop/` (api, worker, frontend, ingress ALB, job de migraciones como pre-upgrade hook). Deploy manual:

```bash
helm upgrade --install petshop ./helm/petshop \
  --namespace petshop --create-namespace \
  --set image.registry=<account>.dkr.ecr.us-east-1.amazonaws.com \
  --set image.tag=<tag> \
  -f values-prod.yaml
```

### Dominio / URL de acceso

El Ingress usa **routing por path** sobre un único host: el frontend responde en `/` y la API en `/api`. No se requiere dominio propio para probar:

```bash
# Obtener el DNS del ALB después del deploy
kubectl get ingress petshop -n petshop \
  -o jsonpath='{.status.loadBalancer.ingress[0].hostname}'
```

- **Frontend**: `http://<alb-dns>/`
- **API**: `http://<alb-dns>/api/v1`

Para usar un dominio propio más adelante: crear un CNAME hacia el DNS del ALB, setear `ingress.host` en `values.yaml` y asociar un certificado ACM con la annotation `alb.ingress.kubernetes.io/certificate-arn`.

> El upstream del proxy nginx del frontend es configurable vía la variable `API_UPSTREAM` (default `api:5000` para docker-compose; el chart de Helm la setea automáticamente al service de la API).

## MCP Server (Model Context Protocol)

The project includes an MCP server that exposes admin operations and database inspection as AI-consumable tools. This lets any MCP client (Windsurf, Claude Desktop, etc.) manage the backoffice conversationally.

### Available Tools

| Category | Tools |
|----------|-------|
| **Dashboard** | `dashboard_stats` |
| **Users** | `list_users`, `get_user`, `update_user`, `deactivate_user` |
| **Products** | `list_products`, `search_products`, `toggle_product`, `feature_product` |
| **Orders** | `list_orders`, `get_order`, `update_order_status` |
| **Stores** | `list_stores`, `toggle_store` |
| **Sellers** | `list_sellers`, `approve_seller`, `reject_seller` |
| **Database** | `inspect_tables`, `inspect_table`, `run_query`, `count_records` |
| **Inventory** | `low_stock_alerts` |

### Running the MCP Server

```bash
cd backend
pip install -r requirements.txt
python -m mcp_server
```

### Windsurf Integration

The MCP config is already set in `.windsurf/mcp.json`. Restart Windsurf to pick it up.

## Architecture Decisions

- **Modular Monolith**: Domain-driven modules ready for microservice extraction
- **Provider Pattern (Payments)**: Abstract interface for MercadoPago, Stripe, future providers
- **Adapter Pattern (Shipping & Payments)**: independent domains, one package per carrier (`app/shipping/carriers/`) and per payment gateway (`app/payments/gateways/`), sharing only a technical HTTP toolkit (`app/shared/http/`)
- **RBAC**: Role-based access control (customer, seller, admin)
- **JWT**: Access + Refresh token strategy with automatic refresh on the frontend
