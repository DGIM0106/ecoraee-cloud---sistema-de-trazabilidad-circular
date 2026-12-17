# Guía de Despliegue en AWS — EcoRAEE Cloud (ECS Fargate + ECR + RDS + S3 + SNS + CloudFront + CloudWatch + IAM)

Esta guía documenta el despliegue de **EcoRAEE Cloud** bajo su arquitectura de **microservicios síncronos en FastAPI + Uvicorn**, preparados para contenedores independientes en **Amazon ECS con AWS Fargate**.

> **Nota sobre valores pendientes:** Todos los valores encerrados entre `<...>` deben ser reemplazados por los identificadores, nombres y secretos reales de tu cuenta de AWS durante el despliegue. No se incluyen credenciales, ARN ni identificadores reales en el repositorio.

---

## 1. Arquitectura de Despliegue en AWS

```mermaid
flowchart LR
    U["Usuario (Navegador)"] --> CF["Amazon CloudFront"]
    CF -->|Contenido estatico SPA| S3F["Amazon S3 (Frontend React/Vite)"]
    CF -->|Archivos publicos cuando aplica| S3E["Amazon S3 (Evidencias RAEE)"]
    U -->|HTTPS API REST| ALB["Application Load Balancer (VPC Subnets Publicas)"]

    subgraph VPC["Amazon VPC (Subnets Privadas - ECS Fargate)"]
        ALB -->|/auth/* :8001| AUTH["ECS Service: autenticar"]
        ALB -->|/catalogos/* :8002| CAT["ECS Service: catalogos"]
        ALB -->|/solicitudes/* y /dispositivos/* :8003| TRAZ["ECS Service: trazabilidad"]
        ALB -->|/red/* :8004| RED["ECS Service: red"]
        ALB -->|/auditoria/* :8005| AUD["ECS Service: auditoria"]

        AUTH -->|HTTP sincrono interno| AUD
        CAT -->|HTTP sincrono interno| AUTH
        CAT -->|HTTP sincrono interno| AUD
        TRAZ -->|HTTP sincrono interno| AUTH
        TRAZ -->|HTTP sincrono interno| CAT
        TRAZ -->|HTTP sincrono interno| AUD
        RED -->|HTTP sincrono interno| AUTH
        RED -->|HTTP sincrono interno| CAT
        RED -->|HTTP sincrono interno| TRAZ
        RED -->|HTTP sincrono interno| AUD

        AUTH --> RDS["Amazon RDS SQL Server :1433"]
        CAT --> RDS
        TRAZ --> RDS
        RED --> RDS
        AUD --> RDS
    end

    TRAZ -->|boto3 sincrono via IAM Task Role| S3E
    TRAZ -->|boto3 sincrono via IAM Task Role| SNS["Amazon SNS (Notificaciones de Eventos)"]
    RED -->|boto3 sincrono via IAM Task Role| SNS
    VPC -->|awslogs driver| CW["Amazon CloudWatch Logs"]
    ECR["Amazon ECR (5 Repositorios)"] -.->|Pull de imagenes| VPC
```

### Servicios de AWS utilizados

| Servicio AWS | Responsabilidad en EcoRAEE Cloud |
| --- | --- |
| **Amazon ECR** | Almacenamiento versionado de las 5 imágenes Docker independientes del backend. |
| **Amazon ECS** | Orquestación de servicios, Task Definitions, despliegues rolling y Service Connect / Cloud Map. |
| **AWS Fargate** | Ejecución serverless de contenedores FastAPI/Uvicorn sin administrar instancias EC2 ni Nginx interno. |
| **Amazon RDS** | Motor central SQL Server con una base de datos independiente por microservicio (`EcoRAEE_Autenticar_DB`, `EcoRAEE_Catalogos_DB`, `EcoRAEE_Trazabilidad_DB`, `EcoRAEE_Red_DB`, `EcoRAEE_Auditoria_DB`). |
| **Amazon S3** | Almacenamiento persistente de evidencias RAEE (`trazabilidad`) y artefactos estáticos del frontend. |
| **Amazon SNS** | Comunicación desacoplada basada en eventos (publicación síncrona con `boto3` desde `trazabilidad` y `red` hacia suscriptores como email o SQS). |
| **Amazon CloudFront** | Distribución CDN del frontend React y, cuando corresponda, acceso a recursos estáticos/públicos en S3 (no se usa para comunicación interna entre microservicios). |
| **Amazon CloudWatch** | Recolección centralizada de logs (`stdout`/`stderr`) y métricas de salud de cada contenedor. |
| **AWS IAM** | Roles de mínimo privilegio (`ecsTaskExecutionRole`, Task Role para S3+SNS en `trazabilidad` y Task Role para SNS en `red`). |

---

## 2. Microservicios y Responsabilidades

| Microservicio | Directorio | Puerto por defecto | Rutas ALB | Dependencias HTTP internas | Servicios AWS (`boto3`) |
| --- | --- | :---: | --- | --- | :---: |
| `auditoria` | `backend/auditoria` | `8005` | `/auditoria/*` | Ninguna | No |
| `autenticar` | `backend/autenticar` | `8001` | `/auth/*` | `auditoria` | No |
| `catalogos` | `backend/catalogos` | `8002` | `/catalogos/*` | `autenticar`, `auditoria` | S3 (`productos/`) |
| `trazabilidad` | `backend/trazabilidad` | `8003` | `/solicitudes/*`, `/dispositivos/*` | `autenticar`, `catalogos`, `auditoria` | S3 + SNS |
| `red` | `backend/red` | `8004` | `/red/*` | `autenticar`, `catalogos`, `trazabilidad`, `auditoria` | SNS |

---

## 3. Valores Pendientes de Configuración antes del Despliegue

Define y prepara los siguientes valores en tu cuenta de AWS:

- `<AWS_ACCOUNT_ID>`: ID numérico de 12 dígitos de tu cuenta AWS.
- `<AWS_REGION>`: Región de despliegue (ejemplo: `us-east-1`).
- `<VPC_ID>`, `<PUBLIC_SUBNET_IDS>`, `<PRIVATE_SUBNET_IDS>`: Red VPC y subredes para ALB, ECS Fargate y RDS.
- `<RDS_ENDPOINT>`, `<DB_NAME>`, `<DB_USER>`, `<DB_PASSWORD>`: Datos de conexión de la instancia Amazon RDS SQL Server (guardar contraseña en AWS Secrets Manager).
- `<S3_BUCKET_EVIDENCIAS>`: Nombre único global del bucket S3 de evidencias.
- `<S3_BUCKET_FRONTEND>`: Nombre único global del bucket S3 del frontend React.
- `<CLOUDFRONT_FRONTEND_DOMAIN>`: Dominio de la distribución CloudFront del frontend (ejemplo: `https://<dist-id>.cloudfront.net` o dominio personalizado).
- `<CLOUDFRONT_EVIDENCIAS_URL>`: Opcional, dominio CloudFront si se distribuyen evidencias públicas.
- `<ECS_CLUSTER_NAME>`: Nombre del clúster ECS (ejemplo: `ecoraee-cluster`).
- `<SERVICE_CONNECT_NAMESPACE>`: Namespace privado de ECS Service Connect / AWS Cloud Map (ejemplo: `ecoraee.local`).
- `<SNS_TOPIC_ARN>`: ARN del tópico de Amazon SNS para eventos de trazabilidad y alertas (ejemplo: `arn:aws:sns:<AWS_REGION>:<AWS_ACCOUNT_ID>:ecoraee-eventos`).

---

## 4. Preparación de Amazon RDS (SQL Server)

1. Crea una instancia **Amazon RDS for SQL Server** en las **subredes privadas** de la VPC (`<PRIVATE_SUBNET_IDS>`).
2. Desactiva **Public access** en producción (usa un bastion/VPN solo para administración puntual si necesitas crear la BD manualmente).
3. Configura el Security Group `<RDS_SG_ID>`:
   - **Inbound:** TCP `1433` únicamente desde el Security Group de las tareas ECS (`<ECS_TASKS_SG_ID>`).
4. Crea las 5 bases de datos en la instancia RDS (`EcoRAEE_Autenticar_DB`, `EcoRAEE_Catalogos_DB`, `EcoRAEE_Trazabilidad_DB`, `EcoRAEE_Red_DB`, `EcoRAEE_Auditoria_DB`) o deja `DB_AUTO_CREATE_DATABASE=true` y `DB_AUTO_CREATE_TABLES=true` en el arranque inicial para que cada microservicio cree su propia base de datos y tablas automáticamente.
5. Crea un secreto en **AWS Secrets Manager** (ejemplo: `ecoraee/rds/credentials`) con las llaves `DB_USER`, `DB_PASSWORD` o `DATABASE_URL` para inyectarlo en las Task Definitions sin escribir credenciales en texto plano.

---

## 5. Preparación de Amazon S3 y Amazon CloudFront

### 5.1 Bucket S3 de Evidencias (`<S3_BUCKET_EVIDENCIAS>`)

1. Crea el bucket en `<AWS_REGION>` con **Block all public access** habilitado (modo privado recomendado con presigned URLs: `S3_USE_PRESIGNED_URLS=true`).
2. Activa cifrado por defecto (SSE-S3 o SSE-KMS) y versionado si requieres trazabilidad histórica de archivos.
3. Configura CORS en el bucket solo para el dominio `<CLOUDFRONT_FRONTEND_DOMAIN>`.
4. Los objetos se organizan automáticamente bajo el prefijo configurable `S3_PREFIX` (por defecto `evidencias/<id_dispositivo>/evidencia_<uuid>.<ext>`).

### 5.2 Bucket S3 de Frontend (`<S3_BUCKET_FRONTEND>`) y Amazon CloudFront

1. Crea el bucket `<S3_BUCKET_FRONTEND>` en `<AWS_REGION>` con acceso público bloqueado.
2. Crea una distribución en **Amazon CloudFront** apuntando a `<S3_BUCKET_FRONTEND>` usando **Origin Access Control (OAC)** para que solo CloudFront pueda leer los objetos del bucket.
3. Configura **Default root object** en `index.html` y **Custom error responses** (`403` y `404` → `/index.html` con código `200`) para el enrutamiento SPA de React.
4. *(Opcional)* Si distribuyes evidencias públicas vía CDN, crea un comportamiento o distribución de CloudFront hacia `<S3_BUCKET_EVIDENCIAS>` y define `CLOUDFRONT_EVIDENCIAS_URL=https://<cloudfront-evidencias-domain>` con `S3_USE_PRESIGNED_URLS=false` en `trazabilidad`.
5. **Importante:** CloudFront se utiliza únicamente para entrega de contenido hacia los clientes finales, nunca para comunicación interna entre microservicios dentro de la VPC.

---

## 6. Configuración de AWS IAM (Mínimo Privilegio)

Crea los siguientes roles de IAM:

### 6.1 ECS Task Execution Role (`<ECS_EXECUTION_ROLE_ARN>`)

Utilizado por el agente de ECS Fargate para descargar imágenes desde ECR, enviar logs a CloudWatch y leer secretos de Secrets Manager:

- Política administrada: `AmazonECSTaskExecutionRolePolicy`
- Permiso acotado adicional si usas Secrets Manager: `secretsmanager:GetSecretValue` únicamente sobre los ARN de los secretos de EcoRAEE.

### 6.2 ECS Task Role para `trazabilidad` (`<TRAZABILIDAD_TASK_ROLE_ARN>`)

Otorga acceso exclusivo al bucket de evidencias y publicación al tópico SNS sin claves estáticas (`AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY` deben permanecer vacías en producción):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EcoRAEEEvidenciasS3RW",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::<S3_BUCKET_EVIDENCIAS>/evidencias/*"
    },
    {
      "Sid": "EcoRAEEEvidenciasListPrefix",
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket"
      ],
      "Resource": "arn:aws:s3:::<S3_BUCKET_EVIDENCIAS>",
      "Condition": {
        "StringLike": {
          "s3:prefix": ["evidencias/*"]
        }
      }
    },
    {
      "Sid": "EcoRAEEEventosSNSPublish",
      "Effect": "Allow",
      "Action": [
        "sns:Publish"
      ],
      "Resource": "<SNS_TOPIC_ARN>"
    }
  ]
}
```

### 6.3 ECS Task Role para `red` (`<RED_TASK_ROLE_ARN>`)

Permite únicamente publicar eventos de alertas operativas y escenarios en Amazon SNS (sin acceso a S3):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EcoRAEERedSNSPublish",
      "Effect": "Allow",
      "Action": [
        "sns:Publish"
      ],
      "Resource": "<SNS_TOPIC_ARN>"
    }
  ]
}
```

Los microservicios `autenticar` y `auditoria` **no requieren permisos sobre S3 ni SNS**; no necesitan Task Role adicional. Para `catalogos` (imágenes de productos), otorga un Task Role de mínimo privilegio con `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` únicamente sobre `arn:aws:s3:::<S3_BUCKET_EVIDENCIAS>/productos/*`.

---

## 7. Construcción, Etiquetado y Publicación de Imágenes en Amazon ECR

1. Crea 5 repositorios en Amazon ECR en `<AWS_REGION>`:
   - `ecoraee/auditoria`
   - `ecoraee/autenticar`
   - `ecoraee/catalogos`
   - `ecoraee/trazabilidad`
   - `ecoraee/red`

2. Autentica Docker contra Amazon ECR:
   ```bash
   aws ecr get-login-password --region <AWS_REGION> | \
     docker login --username AWS --password-stdin <AWS_ACCOUNT_ID>.dkr.ecr.<AWS_REGION>.amazonaws.com
   ```

3. Construye, etiqueta y publica cada microservicio de forma independiente desde `/backend/`:
   ```bash
   for SERVICE in auditoria autenticar catalogos trazabilidad red; do
     docker build -t ecoraee/${SERVICE}:<IMAGE_TAG> ./backend/${SERVICE}
     docker tag ecoraee/${SERVICE}:<IMAGE_TAG> \
       <AWS_ACCOUNT_ID>.dkr.ecr.<AWS_REGION>.amazonaws.com/ecoraee/${SERVICE}:<IMAGE_TAG>
     docker push \
       <AWS_ACCOUNT_ID>.dkr.ecr.<AWS_REGION>.amazonaws.com/ecoraee/${SERVICE}:<IMAGE_TAG>
   done
   ```

---

## 8. Amazon CloudWatch Logs

Antes de crear las Task Definitions, crea un Log Group por microservicio (retención recomendada: 14 o 30 días):

- `/ecs/ecoraee-auditoria`
- `/ecs/ecoraee-autenticar`
- `/ecs/ecoraee-catalogos`
- `/ecs/ecoraee-trazabilidad`
- `/ecs/ecoraee-red`

Cada Task Definition utiliza el driver `awslogs`:

```json
"logConfiguration": {
  "logDriver": "awslogs",
  "options": {
    "awslogs-group": "/ecs/ecoraee-<SERVICIO>",
    "awslogs-region": "<AWS_REGION>",
    "awslogs-stream-prefix": "ecs"
  }
}
```

---

## 9. Variables de Entorno en ECS Task Definitions

### Variables comunes a los 5 microservicios

| Variable | Tipo en ECS | Valor en Producción |
| --- | --- | --- |
| `APP_ENV` | `environment` | `aws` |
| `PORT` | `environment` | `8001` (`autenticar`), `8002` (`catalogos`), `8003` (`trazabilidad`), `8004` (`red`), `8005` (`auditoria`) |
| `LOG_LEVEL` | `environment` | `INFO` |
| `CORS_ORIGINS` | `environment` | `<CLOUDFRONT_FRONTEND_DOMAIN>` |
| `DB_NAME` | `environment` | `EcoRAEE_Autenticar_DB`, `EcoRAEE_Catalogos_DB`, `EcoRAEE_Trazabilidad_DB`, `EcoRAEE_Red_DB` o `EcoRAEE_Auditoria_DB` |
| `AWS_DB_HOST` | `environment` | `<RDS_ENDPOINT>` |
| `AWS_DB_PORT` | `environment` | `1433` |
| `AWS_DB_USER` | `secrets` (Secrets Manager) | `<SECRET_ARN_DB_USER>` |
| `AWS_DB_PASSWORD` | `secrets` (Secrets Manager) | `<SECRET_ARN_DB_PASSWORD>` |
| `DB_DRIVER` | `environment` | `ODBC Driver 17 for SQL Server` |
| `DB_ENCRYPT` | `environment` | `yes` |
| `DB_TRUST_SERVER_CERTIFICATE` | `environment` | `yes` |
| `DB_AUTO_CREATE_DATABASE` | `environment` | `false` (o `true` en el primer despliegue) |
| `DB_AUTO_CREATE_TABLES` | `environment` | `false` (recomendado tras inicializar RDS) |
| `HTTP_TIMEOUT_SECONDS` | `environment` | `5` |

### Variables específicas por microservicio

- **`autenticar`:**
  - `AUDITORIA_SERVICE_URL=http://auditoria.<SERVICE_CONNECT_NAMESPACE>:8005`
- **`catalogos`:**
  - `AUTENTICAR_SERVICE_URL=http://autenticar.<SERVICE_CONNECT_NAMESPACE>:8001`
  - `AUDITORIA_SERVICE_URL=http://auditoria.<SERVICE_CONNECT_NAMESPACE>:8005`
- **`trazabilidad`:**
  - `AWS_REGION=<AWS_REGION>`
  - `AWS_BUCKET_EVIDENCIAS=<S3_BUCKET_EVIDENCIAS>`
  - `S3_PREFIX=evidencias`
  - `S3_USE_PRESIGNED_URLS=true`
  - `S3_PRESIGNED_EXPIRATION=86400`
  - `CLOUDFRONT_EVIDENCIAS_URL=<CLOUDFRONT_EVIDENCIAS_URL>` *(opcional)*
  - `SNS_TOPIC_ARN=<SNS_TOPIC_ARN>` *(opcional, activa publicación síncrona en SNS)*
  - `AUTENTICAR_SERVICE_URL=http://autenticar.<SERVICE_CONNECT_NAMESPACE>:8001`
  - `CATALOGOS_SERVICE_URL=http://catalogos.<SERVICE_CONNECT_NAMESPACE>:8002`
  - `AUDITORIA_SERVICE_URL=http://auditoria.<SERVICE_CONNECT_NAMESPACE>:8005`
- **`red`:**
  - `AWS_REGION=<AWS_REGION>`
  - `SNS_TOPIC_ARN=<SNS_TOPIC_ARN>` *(opcional, activa publicación síncrona en SNS)*
  - `AUTENTICAR_SERVICE_URL=http://autenticar.<SERVICE_CONNECT_NAMESPACE>:8001`
  - `CATALOGOS_SERVICE_URL=http://catalogos.<SERVICE_CONNECT_NAMESPACE>:8002`
  - `TRAZABILIDAD_SERVICE_URL=http://trazabilidad.<SERVICE_CONNECT_NAMESPACE>:8003`
  - `AUDITORIA_SERVICE_URL=http://auditoria.<SERVICE_CONNECT_NAMESPACE>:8005`

---

## 10. Configuración de Task Definitions, Redes y ECS Services (Fargate)

1. **Clúster ECS:** Crea `<ECS_CLUSTER_NAME>` habilitando Container Insights y el namespace de Service Connect `<SERVICE_CONNECT_NAMESPACE>`.
2. **Task Definitions (5 independientes):**
   - **Launch type:** `FARGATE`
   - **Network mode:** `awsvpc`
   - **CPU / Memory base recomendada:** `0.25 vCPU / 512 MB` (`auditoria`, `autenticar`, `catalogos`) y `0.5 vCPU / 1024 MB` (`trazabilidad`, `red`).
   - **Execution Role:** `<ECS_EXECUTION_ROLE_ARN>`.
   - **Task Role:** `<TRAZABILIDAD_TASK_ROLE_ARN>` en `trazabilidad` y `<RED_TASK_ROLE_ARN>` en `red`.
   - **Port mapping:** Puerto del microservicio (`tcp`), con `name` igual al nombre del servicio para Service Connect.
   - **Health check del contenedor:** `CMD-SHELL, curl -sf http://localhost:<PORT>/health || exit 1`.
3. **Application Load Balancer (ALB):**
   - Desplegado en `<PUBLIC_SUBNET_IDS>` con Security Group `<ALB_SG_ID>` permitiendo `80/443` desde Internet.
   - Crea 5 **Target Groups** tipo `ip` (requisito de `awsvpc`/Fargate), cada uno con Health Check HTTP en `/health`:
     - `tg-ecoraee-autenticar` (`:8001`) → regla `/auth/*`
     - `tg-ecoraee-catalogos` (`:8002`) → regla `/catalogos/*`
     - `tg-ecoraee-trazabilidad` (`:8003`) → reglas `/solicitudes/*` y `/dispositivos/*`
     - `tg-ecoraee-red` (`:8004`) → regla `/red/*`
     - `tg-ecoraee-auditoria` (`:8005`) → regla `/auditoria/*`
4. **Security Group de Tareas ECS (`<ECS_TASKS_SG_ID>`):**
   - **Inbound:** puertos `8001-8005` desde `<ALB_SG_ID>` y desde el propio `<ECS_TASKS_SG_ID>` (comunicación interna VPC).
   - **Outbound:** HTTPS (`443`) para ECR/S3/CloudWatch/Secrets Manager (vía NAT Gateway o VPC Endpoints) y TCP `1433` hacia `<RDS_SG_ID>`.
5. **ECS Services (5 independientes):**
   - Ubicados en `<PRIVATE_SUBNET_IDS>`, `Assign public IP: DISABLED`, vinculados a su respectivo Target Group y con ECS Service Connect habilitado (cliente + servidor) para resolución DNS interna síncrona.

---

## 11. Despliegue del Frontend React hacia S3 + CloudFront

1. Configura `frontend/.env.production`:
   ```env
   VITE_API_URL=https://<ALB_CUSTOM_DOMAIN_OR_DNS>
   ```
2. Compila y sincroniza:
   ```bash
   cd frontend
   npm install
   npm run build
   aws s3 sync dist/ s3://<S3_BUCKET_FRONTEND> --delete
   aws cloudfront create-invalidation --distribution-id <CLOUDFRONT_DISTRIBUTION_ID> --paths "/*"
   ```

---

## 12. Actualización y Despliegue Independiente de un Microservicio

Cada microservicio puede actualizarse sin reconstruir ni reiniciar los demás:

```bash
SERVICE=<autenticar|catalogos|trazabilidad|red|auditoria>
TAG=<NEW_IMAGE_TAG>

docker build -t ecoraee/${SERVICE}:${TAG} ./backend/${SERVICE}
docker tag ecoraee/${SERVICE}:${TAG} \
  <AWS_ACCOUNT_ID>.dkr.ecr.<AWS_REGION>.amazonaws.com/ecoraee/${SERVICE}:${TAG}
docker push \
  <AWS_ACCOUNT_ID>.dkr.ecr.<AWS_REGION>.amazonaws.com/ecoraee/${SERVICE}:${TAG}

aws ecs update-service \
  --cluster <ECS_CLUSTER_NAME> \
  --service ecoraee-${SERVICE} \
  --force-new-deployment \
  --region <AWS_REGION>
```

---

## 13. Verificación Post-Despliegue

1. Verifica `/health` en cada Target Group del ALB y confirma HTTP `200`, `"status": "healthy"` y `"database": "connected"` (si RDS no responde, `/health` retorna HTTP `503` para activar recuperación automática en ALB/ECS).
2. Si la base de datos RDS está vacía, ejecuta la inicialización respetando el orden del DAG (disponible vía ALB o internamente en `/seed`):
   - `POST /auth/seed` (`autenticar`)
   - `POST /catalogos/seed` (`catalogos`)
   - `POST /dispositivos/seed` (`trazabilidad`)
   - `POST /red/seed` (`red`)
3. Verifica en CloudWatch Logs que los 5 Log Groups estén recibiendo trazas sin errores de conexión.
4. Prueba el flujo completo desde el frontend en CloudFront: login, catálogos, registro de solicitud/lote/dispositivo, evaluación técnica (RN-02), cierre con evidencia en S3 (`trazabilidad`) y simulación Edmonds-Karp (`red`).
