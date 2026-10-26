# Instructivo: publicar PetShop en AWS

Guía paso a paso para dejar la tienda online en AWS con dominio propio, HTTPS, base de datos administrada y deploy automático desde GitHub.

El repo **ya trae** la infraestructura para el camino recomendado:
- imágenes Docker (API, worker de Celery y frontend con nginx);
- chart de Helm para Kubernetes en `helm/petshop`;
- pipeline de GitHub Actions (`.github/workflows/deploy.yml`) que construye, sube y despliega en cada push a `main`.

> ⏱️ La primera vez lleva **un día de trabajo** aproximadamente. Después, cada deploy es un `git push`.

---

## 0. Panorama

```
                 Usuario
                    │  https://tienda.tudominio.com.ar
                    ▼
     Route 53 (DNS) ──► Application Load Balancer (HTTPS con certificado ACM)
                    │
          ┌─────────┴──────────┐   cluster EKS (Kubernetes)
          ▼  /                 ▼  /api
   frontend (nginx)       API Flask (gunicorn) ──┬──► RDS PostgreSQL 16
     x2 pods                 x2 pods             ├──► ElastiCache Redis 7
                          worker Celery  ────────┤    (cache, rate limit, colas)
                          beat Celery (tareas    └──► S3 (imágenes)
                          programadas)                SES (emails)
```

### Qué servicio de AWS cumple cada función

| Necesidad | Servicio | Por qué |
|---|---|---|
| Correr los contenedores | **EKS** (Kubernetes) + nodos EC2 | Es lo que soporta el chart del repo. |
| Base de datos | **RDS PostgreSQL 16** | Backups automáticos, parches y alta disponibilidad opcional. |
| Cache, colas y rate limit | **ElastiCache Redis 7** | Lo usan Flask-Limiter, Flask-Caching y Celery. |
| Imágenes | **S3** | El código ya sube ahí (`app/shared/storage.py`). |
| Entrada HTTPS | **ALB** + **ACM** | El chart crea el ALB solo; ACM da el certificado gratis. |
| Dominio | **Route 53** (o el DNS que ya uses) | |
| Registro de imágenes Docker | **ECR** | |
| Emails | **SES** | Confirmaciones de pedido y recordatorios de turnos. |
| Deploy | **GitHub Actions** + OIDC | Sin claves de AWS guardadas en GitHub. |

### Costo aproximado

Precios on-demand en `us-east-1`. **Son estimaciones:** confirmalas en la [calculadora de AWS](https://calculator.aws/).

| Recurso | USD/mes aprox. |
|---|---|
| EKS (plano de control) | 73 |
| 2 nodos `t3.medium` | 60 |
| RDS `db.t4g.small`, 20 GB, una sola zona | 30 |
| ElastiCache `cache.t4g.micro` | 12 |
| Application Load Balancer | 20 |
| NAT Gateway (salida a internet de los nodos) | 35 |
| S3, ECR, Route 53, Secrets, SES | 5 |
| **Total** | **~235** |

- **Región São Paulo (`sa-east-1`):** menor latencia desde Argentina, pero cuesta entre 40% y 60% más.
- **Más barato para arrancar:** ver el [anexo](#anexo-alternativa-económica-para-demo-o-staging) (~USD 50–70/mes, con menos resiliencia).

---

## 1. Antes de empezar

### 1.1 Cuenta de AWS
1. Creá la cuenta y **activá MFA en el usuario root**. No lo uses más para el día a día.
2. En **IAM Identity Center** creá tu usuario con permisos de administrador y trabajá con ese.
3. En **Billing → Budgets** creá un presupuesto, por ejemplo USD 300, con alerta por email al 80%.

### 1.2 Herramientas en tu PC
| Herramienta | Para qué |
|---|---|
| [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) | Todo lo de AWS. Configurala con `aws configure sso`. |
| [eksctl](https://eksctl.io/installation/) | Crear el cluster. |
| [kubectl](https://kubernetes.io/docs/tasks/tools/) | Ver pods y logs, y crear el admin. |
| [Helm 3](https://helm.sh/docs/intro/install/) | Instalar el controlador del ALB. |

### 1.3 Variables que se usan en esta guía
```bash
export AWS_REGION=us-east-1            # o sa-east-1
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
export CLUSTER=petshop
export DOMAIN=tienda.tudominio.com.ar
export BUCKET=petshop-imagenes-prod    # el nombre tiene que ser único en todo AWS
export PRIVATE_BUCKET=petshop-privado-prod  # fotos de mascotas: nunca público
```
> Si elegís otra región, cambiá también `AWS_REGION` en `.github/workflows/deploy.yml` y en `helm/petshop/values-prod.yaml`.

### 1.4 Cuentas externas
- **Dominio:**
  - un `.com.ar` se registra en [NIC Argentina](https://nic.ar);
  - un `.com` se puede registrar directo en Route 53.
- **reCAPTCHA v3:** en [google.com/recaptcha/admin](https://www.google.com/recaptcha/admin) registrá el dominio y obtené la *site key* (pública) y la *secret key*.
- **Pagos:**
  - **Stripe:** no abre cuentas a comercios radicados en Argentina.
  - **MercadoPago:** para cobrar en pesos hace falta, y su integración está **pendiente** (ver [PENDIENTES.md](PENDIENTES.md)).
  - Mientras tanto se puede operar con medios de pago manuales (transferencia, efectivo).

---

## 2. Cluster EKS

```bash
eksctl create cluster \
  --name $CLUSTER --region $AWS_REGION --version 1.30 \
  --nodegroup-name default --node-type t3.medium \
  --nodes 2 --nodes-min 2 --nodes-max 4 --managed \
  --with-oidc
```
Tarda unos 20 minutos. Crea una VPC con subredes públicas y privadas, el NAT Gateway, los nodos y el proveedor OIDC (necesario para darle permisos de AWS a los pods). Al terminar, `kubectl get nodes` tiene que mostrar 2 nodos `Ready`.

### 2.1 AWS Load Balancer Controller
Es el componente que crea el ALB a partir del Ingress del chart. Seguí la [guía oficial](https://docs.aws.amazon.com/eks/latest/userguide/lbc-helm.html); en resumen:

```bash
# 1) Política IAM. Usá la versión que indique la guía oficial.
curl -o iam_policy.json https://raw.githubusercontent.com/kubernetes-sigs/aws-load-balancer-controller/v2.8.2/docs/install/iam_policy.json
aws iam create-policy --policy-name AWSLoadBalancerControllerIAMPolicy --policy-document file://iam_policy.json

# 2) Service account con esa política
eksctl create iamserviceaccount --cluster $CLUSTER --namespace kube-system \
  --name aws-load-balancer-controller --role-name AmazonEKSLoadBalancerControllerRole \
  --attach-policy-arn arn:aws:iam::$ACCOUNT_ID:policy/AWSLoadBalancerControllerIAMPolicy --approve

# 3) Instalar el controlador
helm repo add eks https://aws.github.io/eks-charts && helm repo update
helm install aws-load-balancer-controller eks/aws-load-balancer-controller -n kube-system \
  --set clusterName=$CLUSTER --set serviceAccount.create=false \
  --set serviceAccount.name=aws-load-balancer-controller
```

---

## 3. Base de datos y Redis

Los dos tienen que estar **en la VPC del cluster** y **sin acceso público**.

### 3.1 RDS PostgreSQL
En la consola: **RDS → Create database**.
- Motor **PostgreSQL 16**, plantilla *Production* o *Dev/Test*, instancia `db.t4g.small`.
- Usuario `petshop` y una contraseña larga. Guardala.
- **Conectividad:**
  - VPC: la que creó eksctl (`eksctl-petshop-cluster/VPC`).
  - **Public access: No.**
  - Security group: uno nuevo, `petshop-db`.
- **Additional configuration:** nombre inicial de la base `petshop`, backups automáticos de **7 días**, cifrado activado y **deletion protection** activado.
- Si querés tolerancia a la caída de una zona, activá *Multi-AZ* (duplica el costo de RDS).

Después, en el security group `petshop-db` agregá una regla de entrada **PostgreSQL 5432** con origen el *security group del cluster*. Lo encontrás en EKS → cluster → Networking → *Cluster security group*.

La URL de conexión queda así:
```
postgresql://petshop:<CONTRASEÑA>@<endpoint-rds>:5432/petshop?sslmode=require
```

### 3.2 ElastiCache Redis
**ElastiCache → Redis OSS → Create**, en modo *Design your own cache*, *cluster mode disabled*, nodo `cache.t4g.micro`. Misma VPC, subredes privadas y un security group `petshop-redis` con entrada **6379** desde el security group del cluster.

Con el endpoint primario armás:
```
REDIS_URL=redis://<endpoint>:6379/0
CELERY_BROKER_URL=redis://<endpoint>:6379/1
CELERY_RESULT_BACKEND=redis://<endpoint>:6379/1
```
> Si activás *encryption in transit*, las URLs empiezan con `rediss://` (doble s).

---

## 4. Imágenes en S3 y permisos de los pods

### 4.1 Bucket
```bash
aws s3api create-bucket --bucket $BUCKET --region $AWS_REGION
# (fuera de us-east-1 agregá: --create-bucket-configuration LocationConstraint=$AWS_REGION)
```
La app hoy guarda **URLs públicas** del estilo `https://<bucket>.s3.<region>.amazonaws.com/products/...`, así que el bucket tiene que permitir lectura pública de esos objetos:

1. En **Permissions → Block public access**, desmarcá solo *"Block public access … through new/any public bucket policies"*. Las opciones de ACL dejalas bloqueadas.
2. Cargá esta **bucket policy**, reemplazando `petshop-imagenes-prod` por el nombre de tu bucket:
```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "PublicReadImages",
    "Effect": "Allow",
    "Principal": "*",
    "Action": "s3:GetObject",
    "Resource": [
      "arn:aws:s3:::petshop-imagenes-prod/products/*",
      "arn:aws:s3:::petshop-imagenes-prod/stores/*",
      "arn:aws:s3:::petshop-imagenes-prod/avatars/*"
    ]
  }]
}
```
### 4.1 bis Bucket privado (fotos de mascotas)
Las fotos de las mascotas **no** pueden ser públicas. Van en un bucket aparte, con el bloqueo de acceso público **totalmente activado** (el valor por defecto) y sin bucket policy pública. La API las sirve después de verificar que quien las pide es el dueño.
```bash
aws s3api create-bucket --bucket $PRIVATE_BUCKET --region $AWS_REGION
aws s3api put-public-access-block --bucket $PRIVATE_BUCKET   --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```
> Si falta `AWS_S3_PRIVATE_BUCKET`, todo funciona salvo la subida de fotos de mascotas, que responde un error 503.
>
> Mejora opcional: poner **CloudFront** adelante del bucket (cache y HTTPS propio).

### 4.2 Rol IAM para la API (IRSA)
Los pods de la API, el worker y el beat usan la ServiceAccount `petshop` del namespace `petshop`, que crea el chart. Hay que darle permiso sobre el bucket:

```bash
cat > petshop-app-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
    "Resource": ["arn:aws:s3:::$BUCKET/*", "arn:aws:s3:::$PRIVATE_BUCKET/*"]
  }]
}
EOF
aws iam create-policy --policy-name petshop-app --policy-document file://petshop-app-policy.json

eksctl create iamserviceaccount --cluster $CLUSTER --namespace petshop --name petshop \
  --role-name petshop-app --role-only \
  --attach-policy-arn arn:aws:iam::$ACCOUNT_ID:policy/petshop-app --approve
```
El ARN del rol (`arn:aws:iam::<ACCOUNT_ID>:role/petshop-app`) va en `values-prod.yaml` (paso 7).

---

## 5. Dominio y certificado HTTPS

1. **Route 53 → Hosted zones → Create** con tu dominio. Si el dominio está en NIC Argentina u otro registrador, cambiá ahí los *nameservers* por los 4 que te da Route 53.
2. **ACM → Request certificate** (en la **misma región** del cluster) para `tienda.tudominio.com.ar`. Validación por DNS → *Create records in Route 53*. Esperá a que quede **Issued** (5 a 30 minutos).
3. Copiá el **ARN del certificado**.

---

## 6. ECR y acceso de GitHub Actions

### 6.1 Repositorios de imágenes
```bash
for r in petshop-api petshop-worker petshop-frontend; do
  aws ecr create-repository --repository-name $r --image-scanning-configuration scanOnPush=true
done
```

### 6.2 OIDC: GitHub entra a AWS sin claves
1. **IAM → Identity providers → Add provider:**
   - tipo *OpenID Connect*;
   - URL `https://token.actions.githubusercontent.com`;
   - audience `sts.amazonaws.com`.
2. **IAM → Roles → Create role → Web identity**, con ese proveedor, y nombralo `github-deploy`. Después editá la *trust policy* para que **solo** este repo y el environment `production` puedan asumirlo:
```json
"Condition": {
  "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": "repo:Lucho1995/petshop:environment:production"
  }
}
```
3. Permisos del rol:
   - la política administrada `AmazonEC2ContainerRegistryPowerUser`;
   - una política inline con `eks:DescribeCluster` sobre el cluster.
4. Dale acceso al cluster:
```bash
aws eks create-access-entry --cluster-name $CLUSTER --principal-arn arn:aws:iam::$ACCOUNT_ID:role/github-deploy
aws eks associate-access-policy --cluster-name $CLUSTER \
  --principal-arn arn:aws:iam::$ACCOUNT_ID:role/github-deploy \
  --policy-arn arn:aws:eks::aws:cluster-access-policy/AmazonEKSClusterAdminPolicy \
  --access-scope type=cluster
```

---

## 7. Configuración del repo

### 7.1 `helm/petshop/values-prod.yaml` (se commitea, no tiene secretos)
```yaml
ingress:
  host: tienda.tudominio.com.ar
  certificateArn: arn:aws:acm:us-east-1:<ACCOUNT_ID>:certificate/<id>
serviceAccount:
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::<ACCOUNT_ID>:role/petshop-app
config:
  AWS_REGION: us-east-1
  AWS_S3_BUCKET: petshop-imagenes-prod
  AWS_S3_PRIVATE_BUCKET: petshop-privado-prod
  MAIL_FRONTEND_URL: https://tienda.tudominio.com.ar
```

### 7.2 GitHub: Settings → Environments → `production`
Generá cada clave aleatoria con:
```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

**Secrets**

| Nombre | Valor |
|---|---|
| `AWS_DEPLOY_ROLE_ARN` | ARN del rol `github-deploy` |
| `APP_SECRET_KEY` | clave aleatoria |
| `APP_JWT_SECRET_KEY` | otra clave aleatoria, **distinta** de la anterior |
| `APP_DATABASE_URL` | la URL de RDS (paso 3.1) |
| `APP_REDIS_URL`, `APP_CELERY_BROKER_URL`, `APP_CELERY_RESULT_BACKEND` | las URLs de Redis (paso 3.2) |
| `APP_RECAPTCHA_SECRET_KEY` | secret key de reCAPTCHA |
| `APP_CREDENTIALS_ENCRYPTION_KEY` | Clave que cifra las credenciales de Andreani, Mercado Pago, etc. Se genera con `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`. **Si se cambia, hay que volver a cargar las credenciales.** |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | solo si usás Stripe |
| `APP_MAIL_SMTP_USER`, `APP_MAIL_SMTP_PASSWORD` | credenciales SMTP de SES (paso 8) |

**Variables**

| Nombre | Valor |
|---|---|
| `RECAPTCHA_SITE_KEY` | site key pública de reCAPTCHA |

> Si falta alguno de los secretos obligatorios, la API **no arranca**, a propósito: se niega a correr con claves vacías o por defecto.

---

## 8. Emails con SES (opcional al inicio, necesario para producción)

1. **SES → Identities → Create identity → Domain**, con tu dominio. Con Route 53 los registros DKIM se crean solos.
2. Las cuentas nuevas arrancan en *sandbox* (solo pueden enviar a direcciones verificadas). Pedí **Request production access**.
3. **SMTP settings → Create SMTP credentials**: te da el usuario y la contraseña para los secretos `APP_MAIL_SMTP_*`.
4. En `values-prod.yaml` configurá:
   - `MAIL_BACKEND: smtp`
   - `MAIL_SMTP_HOST: email-smtp.<región>.amazonaws.com`
   - `MAIL_DEFAULT_SENDER` con una dirección de tu dominio.

---

## 9. Primer deploy

1. Mergeá `develop` en `main` y pusheá, o en GitHub → **Actions → Deploy to EKS → Run workflow**.
2. El pipeline hace esto:
   - construye las 3 imágenes y las sube a ECR;
   - ejecuta las **migraciones** (`flask db upgrade`) antes de actualizar;
   - despliega la API, el worker, el beat y el frontend;
   - espera a que todo esté sano.
3. Verificá:
```bash
aws eks update-kubeconfig --name $CLUSTER --region $AWS_REGION
kubectl get pods -n petshop            # todo en Running
kubectl get ingress petshop -n petshop # columna ADDRESS = DNS del ALB
```
4. En **Route 53** creá un registro **A – Alias** para `tienda.tudominio.com.ar` apuntando al ALB.

### 9.1 Crear el administrador
**No ejecutes `seed.py` en producción.** Carga usuarios de prueba con contraseñas conocidas, y por eso se niega a correr. Creá el admin con:
```bash
kubectl exec -it -n petshop deploy/petshop-api -- flask create-admin --email vos@tudominio.com.ar
```
Te pide la contraseña sin mostrarla (mínimo 10 caracteres).

### 9.2 Datos iniciales desde el panel `/admin`
1. **Países** y provincias habilitados.
2. **Métodos de envío** y **zonas de envío**.
3. **Medios de pago**.
4. **Tiendas** y **vendedores**.
5. **Veterinarios** con sus horarios.
6. **Promociones** (opcional).

### 9.3 Stripe (si aplica)
En Stripe → Developers → Webhooks, agregá `https://tienda.tudominio.com.ar/api/v1/payments/webhooks/stripe` y copiá el *signing secret* en `STRIPE_WEBHOOK_SECRET`. Detalle en [payments/02-stripe-setup.md](payments/02-stripe-setup.md).

### 9.4 Checklist de salida
- [ ] `https://` carga con candado y `http://` redirige a `https://`.
- [ ] Registro y login funcionan (reCAPTCHA OK).
- [ ] Subir una imagen de producto o tienda funciona (permisos de S3 OK).
- [ ] Cargar una mascota con foto: la foto se ve en la ficha y **no** se abre desde una ventana sin sesión.
- [ ] Una compra de punta a punta: carrito → checkout → pedido.
- [ ] Reservar un turno y recibir el email (si SES está activo).
- [ ] Una promoción automática se aplica en el checkout.
- [ ] `https://tienda.tudominio.com.ar/api/v1/health` responde OK.

---

## 10. Operación del día a día

| Tarea | Cómo |
|---|---|
| **Publicar cambios** | Merge a `main`. El deploy es automático y sin cortes: los pods se reemplazan de a uno. |
| **Volver atrás** | `helm history petshop -n petshop` y después `helm rollback petshop <revisión> -n petshop`. |
| **Ver logs** | `kubectl logs -n petshop deploy/petshop-api -f` (también `petshop-worker` y `petshop-beat`). Para guardarlos: activá *CloudWatch Container Insights*. |
| **Más capacidad** | Subí `api.replicas` en `values-prod.yaml`, o los nodos con `eksctl scale nodegroup`. |
| **Backups** | RDS hace backups diarios (7 días). Antes de una migración grande, sacá un *snapshot* manual. |
| **Restaurar la base** | RDS → *Restore to point in time* crea una instancia nueva; cambiá `APP_DATABASE_URL` y redeployá. |
| **Costos** | Revisá *Cost Explorer* una vez por semana el primer mes. |
| **Actualizar Kubernetes** | EKS soporta cada versión unos 14 meses. Actualizá con `eksctl upgrade cluster` cuando AWS avise. |

### Seguridad en producción
- [ ] MFA en root y en todos los usuarios IAM.
- [ ] RDS y Redis **sin acceso público** y con security groups solo desde el cluster.
- [ ] Deletion protection en RDS.
- [ ] Secretos solo en GitHub Secrets, nunca en el repo ni en `values-prod.yaml`.
- [ ] Rotar `APP_SECRET_KEY` y `APP_JWT_SECRET_KEY` si alguien con acceso se va. Ojo: rotar la JWT key cierra todas las sesiones.
- [ ] Alarmas de presupuesto activas.
- [ ] Opcional: **AWS WAF** en el ALB con las reglas administradas *Core rule set* y *IP reputation*.

---

## Anexo: alternativa económica para demo o staging

Una sola instancia EC2 con Docker Compose, por ~USD 50–70/mes. Sirve para mostrar el proyecto o para pruebas, **no** para producción con tráfico real: no tiene alta disponibilidad y los deploys son manuales.

1. **EC2** `t3.medium` (Amazon Linux 2023 o Ubuntu 24.04), con un *Elastic IP* y un security group con 80 y 443 abiertos. El 22 solo desde tu IP; mejor todavía, usá *SSM Session Manager*.
2. **RDS** `db.t4g.micro` y Redis en contenedor, o todo en contenedores si es solo una demo.
3. Instalá Docker y clonar el repo.
4. Hace falta un `docker-compose.prod.yml`: el `docker-compose.yml` actual es **de desarrollo** (monta el código, expone la base y no tiene HTTPS). Lo mínimo que tiene que tener:
   - `FLASK_ENV=production` y los secretos en un `.env` fuera del repo;
   - sin `volumes` de código ni puertos de base de datos expuestos;
   - un proxy con HTTPS automático (Caddy o Traefik con Let's Encrypt) adelante del contenedor `frontend`;
   - la migración `flask db upgrade` al arrancar.

   Si se elige este camino, lo armamos como tarea aparte.
5. Permisos de S3: asociá a la instancia un **IAM instance profile** con la política `petshop-app` del paso 4.2.
