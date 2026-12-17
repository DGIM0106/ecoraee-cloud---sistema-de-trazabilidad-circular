# Migración del Backend de EcoRAEE Cloud a Microservicios

Este documento describe los cambios estructurales, de persistencia, comunicación, contenedorización y preparación para AWS realizados al refactorizar el backend monolítico de EcoRAEE Cloud hacia una arquitectura de microservicios independientes y estrictamente síncronos.

---

## 1. Arquitectura Anterior (Monolito)

Anteriormente todo el backend residía en una sola aplicación FastAPI dentro de `/backend/`:

```text
/backend
  main.py
  MyDbContext.py
  requirements.txt
  /app/routers
    router_users.py
    router_catalogs.py
    router_solicitudes.py
    router_dispositivos.py
    router_network.py
  /dtos
    dto_common.py, dto_users.py, dto_catalogs.py, dto_traceability.py, dto_network.py
  /models
    model_users.py, model_catalogs.py, model_traceability.py, model_network.py
  /services
    audit_service.py, flow_service.py, s3_service.py, seed_service.py
```

Limitaciones de la estructura anterior:
- Un único punto de entrada (`main.py`), una única sesión de base de datos y un solo contenedor/proceso.
- Los routers importaban modelos y tablas de otros dominios directamente (por ejemplo, `router_dispositivos.py` y `router_network.py` consultaban tablas de usuarios, catálogos, solicitudes e inventario directamente en SQL).
- `s3_service.py` guardaba archivos en disco local (`/uploads`) por defecto, incompatible con contenedores efímeros en ECS Fargate.
- `MyDbContext.py` dependía únicamente de una cadena `DATABASE_URL` fija sin soporte para variables individuales de RDS ni parámetros de pool (`pool_pre_ping`).

---

## 2. Microservicios Identificados y Responsabilidades

La separación respeta exactamente los dominios de negocio existentes y forma un **grafo acíclico dirigido (DAG)** sin ciclos de dependencia:

| Microservicio | Carpeta | Puerto | Tablas propias (`EcoRAEE_DB`) | Responsabilidad principal |
| --- | --- | :---: | --- | --- |
| **Auditoría** | `/backend/auditoria` | `8005` | `AUDITORIA` | Registro y consulta de trazas de auditoría del sistema (`/auditoria/*`). Sin dependencias salientes. |
| **Autenticación y Usuarios** | `/backend/autenticar` | `8001` | `ORGANIZACION`, `ROL`, `USUARIO` | Autenticación, gestión RBAC de usuarios, roles y organizaciones (`/auth/*`). |
| **Catálogos e Inventario** | `/backend/catalogos` | `8002` | `TIPO_CENTRO`, `CENTRO`, `CATEGORIA`, `OBJETO`, `CONDICION`, `ESTADO_CATALOGO`, `INVENTARIO` | Administración de catálogos controlados en BD e inventario por centro y categoría (`/catalogos/*`). |
| **Trazabilidad RAEE** | `/backend/trazabilidad` | `8003` | `SOLICITUD`, `LOTE`, `DISPOSITIVO`, `EVALUACION_TECNICA`, `HISTORIAL_ESTADOS`, `TRANSFERENCIA_MOVIMIENTO`, `TRATAMIENTO`, `EVIDENCIA` | Solicitudes, lotes, dispositivos, evaluaciones (RN-02), transferencias (RN-03), cierre de trazabilidad (RN-04, RN-08) y gestión síncrona de evidencias en Amazon S3 (`/solicitudes/*`, `/dispositivos/*`). |
| **Red de Flujo y Dashboard** | `/backend/red` | `8004` | `NODO`, `ARISTA`, `ESCENARIO`, `INDICADOR`, `ALERTA` | Modelo matemático Edmonds-Karp (flujo máximo y corte mínimo), reglas formalizadas, alertas operativas y dashboard consolidado (`/red/*`). |

### Decisión arquitectónica sobre `trazabilidad` y `auditoria`

- `router_solicitudes.py` y `router_dispositivos.py` se mantuvieron juntos dentro del microservicio `trazabilidad` (alineados con los archivos originales `model_traceability.py` y `dto_traceability.py`) porque `SOLICITUD`, `LOTE` y `DISPOSITIVO` tienen relación bidireccional en los contratos de API (`total_dispositivos` por lote/solicitud y resolución de lote/solicitud por dispositivo). Separarlos habría creado un ciclo de dependencias o requerido alterar columnas existentes de BD.
- `AUDITORIA` se separó en su propio microservicio (`auditoria`, nivel 0 del DAG) para evitar ciclos entre `red` (que lee auditoría para el dashboard) y los servicios `autenticar`, `catalogos` y `trazabilidad` (que escriben eventos de auditoría).
- `ModelInventario` se trasladó al dominio `catalogos`, donde ya residían sus DTOs (`dto_catalogs.py`) y endpoints (`/catalogos/inventario`), dejando sus claves foráneas (`CENTRO` y `CATEGORIA`) 100% internas a `catalogos`.

---

## 3. Cambios Estructurales y Archivos Trasladados / Creados

### Eliminados (monolito anterior)
- `backend/main.py`
- `backend/MyDbContext.py`
- `backend/requirements.txt`
- `backend/app/routers/*`
- `backend/dtos/*`
- `backend/models/*`
- `backend/services/*`

### Creados por microservicio (`/backend/<servicio>/`)
Cada uno de los 5 microservicios (`auditoria`, `autenticar`, `catalogos`, `trazabilidad`, `red`) ahora contiene:
- `MyDBContext.py`
- `main.py`
- `requirements.txt`
- `Dockerfile`
- `.env.example`
- `models/` (solo las tablas de su dominio)
- `dtos/` (solo los DTOs de su dominio)
- `routers/` (sus propios endpoints FastAPI síncronos)
- `services/` (cuando aplica: clientes HTTP síncronos, `seed_service.py`, `s3_service.py` en `trazabilidad`, `flow_service.py` en `red`)

### Archivos globales creados/actualizados
- `backend/docker-compose.yml`: orquestación local de los 5 microservicios + perfil opcional `local-db` para SQL Server local.
- `backend/.env.example`: plantilla global de variables de entorno sin credenciales reales.
- `backend/MICROSERVICES_MIGRATION.md`: este documento.
- `DEPLOY_AWS.md`: actualizado para Amazon ECR, ECS, Fargate, RDS, S3, CloudFront, CloudWatch e IAM.
- `frontend/src/api/client.ts` y `frontend/.env.example`: compatibilidad mantenida con `VITE_API_URL` (ALB/CloudFront en AWS) y soporte opcional de URLs por microservicio en desarrollo local.

---

## 4. Base de Datos y Conexiones (Motor Central SQL Server + BD por Microservicio)

- Todos los microservicios comparten un único motor SQL Server central (contenedor `sqlserver` en local o instancia Amazon RDS en AWS), pero cada microservicio administra su **propia base de datos independiente**:
  - `auditoria` → `EcoRAEE_Auditoria_DB`
  - `autenticar` → `EcoRAEE_Autenticar_DB`
  - `catalogos` → `EcoRAEE_Catalogos_DB`
  - `trazabilidad` → `EcoRAEE_Trazabilidad_DB`
  - `red` → `EcoRAEE_Red_DB`
- Cada `MyDBContext.py` evalúa el perfil `APP_ENV`:
  - **`APP_ENV=local`:** utiliza las variables locales (`LOCAL_DB_HOST`, `LOCAL_DB_PORT`, `LOCAL_DB_USER`, `LOCAL_DB_PASSWORD` o `LOCAL_DATABASE_URL`) apuntando al motor SQL Server central en Docker.
  - **`APP_ENV=aws`:** utiliza las variables de entorno de AWS RDS definidas en `.env` o ECS (`DATABASE_URL` / `AWS_DATABASE_URL` o `AWS_DB_HOST`, `AWS_DB_PORT`, `AWS_DB_USER`, `AWS_DB_PASSWORD`), asignando automáticamente el `DB_NAME` propio del microservicio.
- Con `DB_AUTO_CREATE_DATABASE=true` y `DB_AUTO_CREATE_TABLES=true`, cada microservicio verifica y crea automáticamente su base de datos en `master` y sus tablas al arrancar (de forma síncrona).
- Incluye `pool_pre_ping=True`, `pool_recycle`, `pool_size` y `max_overflow` configurables por entorno.
- Ningún microservicio accede a las tablas de otro dominio; las sesiones se cierran mediante `with Session(engine) as session:`.

---

## 5. Comunicación Síncrona entre Microservicios

Toda la comunicación entre servicios se realiza vía HTTP síncrono con la biblioteca `requests` (sin `async`/`await`) y URLs configuradas por variables de entorno:

```text
auditoria (8005)      <-- nivel 0 (sin dependencias salientes)
autenticar (8001)     --> auditoria
catalogos (8002)      --> autenticar, auditoria
trazabilidad (8003)   --> autenticar, catalogos, auditoria
red (8004)            --> autenticar, catalogos, trazabilidad, auditoria
```

- Manejo explícito de errores HTTP: un `404` remoto se propaga como entidad inexistente en las validaciones de dominio, mientras que fallos de red/timeout devuelven `503 Service Unavailable` o `502 Bad Gateway`.
- El envío de eventos de auditoría es tolerante a fallos temporales (`best-effort` con timeout configurable `HTTP_TIMEOUT_SECONDS`) para que los servicios puedan operar de manera independiente.
- **Comunicación desacoplada con Amazon SNS (síncrona vía `boto3`):** `trazabilidad/services/sns_service.py` y `red/services/sns_service.py` publican eventos de dominio (`DISPOSITIVO_REGISTRADO`, `SOLICITUD_CREADA`, `SOLICITUD_ACTUALIZADA`, `LOTE_CREADO`, `EVALUACION_TECNICA_REGISTRADA`, `TRANSFERENCIA_REGISTRADA`, `TRAZABILIDAD_CERRADA`, `ALERTA_OPERATIVA_CREADA`, `ESCENARIO_FLUJO_GUARDADO`) mediante `boto3.client("sns").publish(...)` cuando `SNS_TOPIC_ARN` está configurado, manteniendo programación 100% síncrona y tolerancia a fallos (`best-effort`).

---

## 6. Almacenamiento en Amazon S3 (`trazabilidad`)

El servicio `backend/trazabilidad/services/s3_service.py` opera exclusivamente con `boto3` síncrono (sin almacenamiento en disco dentro del contenedor):
- **Subida:** `POST /dispositivos/tratamientos` sube archivos permitidos (`PDF`, `JPG`, `PNG`, `DOCX`) a `s3://<AWS_BUCKET_EVIDENCIAS>/<S3_PREFIX>/<id_dispositivo>/evidencia_<uuid>.<ext>`, persiste la clave S3 compacta (`s3_key`) en BD para evitar truncamientos de URLs presignadas con STS y retorna una URL de acceso presignada vigente (o CloudFront).
- **Consulta:** `GET /dispositivos/`, `GET /dispositivos/{id_dispositivo}` y `GET /dispositivos/evidencias/{id_evidencia}` resuelven dinámicamente una URL presignada vigente (o URL de CloudFront si `S3_USE_PRESIGNED_URLS=false` y `CLOUDFRONT_EVIDENCIAS_URL` está configurado).
- **Eliminación:** `DELETE /dispositivos/evidencias/{id_evidencia}` y `DELETE /dispositivos/{id_dispositivo}` eliminan el objeto en S3 mediante `delete_object`.
- **Autenticación AWS:** prioriza el **ECS IAM Task Role** (cadena de credenciales estándar de `boto3`); las variables `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` y `AWS_SESSION_TOKEN` se dejan vacías en producción.

---

## 7. Gestión de Variables de Entorno

- Plantilla global: `backend/.env.example`.
- Plantillas individuales: `backend/<servicio>/.env.example`.
- Ningún archivo versionado contiene credenciales reales.
- Separación clara entre:
  - **Desarrollo local:** puertos `8001-8005`, URLs internas `http://<servicio>:<puerto>` en la red Docker `ecoraee-network` y `.env` local (ignorado por Git).
  - **Producción AWS ECS:** credenciales de RDS inyectadas desde AWS Secrets Manager, permisos S3/SNS mediante IAM Task Roles y URLs internas resueltas mediante ECS Service Connect / AWS Cloud Map.

---

## 8. Ejecución Local

### 8.1 Ejecutar todo el backend con Docker Compose

Desde `/backend/`:

```bash
cp .env.example .env
# Con APP_ENV=local levanta el motor SQL Server central y los 5 microservicios con sus 5 BDs
docker compose up --build -d
```

Para cambiar a Amazon RDS, solo edita `APP_ENV=aws` en `backend/.env` (asegurando que `DATABASE_URL` o `AWS_DB_*` apunten a tu instancia RDS) y ejecuta `docker compose up -d --force-recreate`.

Verificación rápida de salud:
- `http://localhost:8001/health` (`autenticar`)
- `http://localhost:8002/health` (`catalogos`)
- `http://localhost:8003/health` (`trazabilidad`)
- `http://localhost:8004/health` (`red`)
- `http://localhost:8005/health` (`auditoria`)

### 8.2 Ejecutar un microservicio individualmente

Sin contenedores (ejemplo con `autenticar`):

```bash
cd backend/autenticar
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8001
```

Con Docker independiente (ejemplo con `trazabilidad`):

```bash
docker build -t ecoraee/trazabilidad:local ./backend/trazabilidad
docker run --rm -p 8003:8003 --env-file ./backend/trazabilidad/.env ecoraee/trazabilidad:local
```

Con Docker Compose levantando un solo servicio sin depender de los demás:

```bash
cd backend
docker compose up --build autenticar
```

---

## 9. Preparación para AWS y Tareas Pendientes

### Cambios implementados para AWS
- Contenedores independientes sin Nginx, ejecutando Uvicorn en `0.0.0.0:${PORT}` con usuario no-root, `PYTHONUNBUFFERED=1` (logs directos a CloudWatch) y `HEALTHCHECK` en `/health`.
- Conexión RDS preparada vía variables de entorno y pool con `pool_pre_ping=True`.
- Integración S3 estrictamente síncrona con `boto3`, soporte de IAM Task Role, presigned URLs y CloudFront.
- Eliminación total de almacenamiento de evidencias en disco local del contenedor.

### Tareas pendientes de aprovisionamiento manual en AWS
1. Crear los 5 repositorios en Amazon ECR y publicar las imágenes.
2. Configurar la VPC, subredes privadas/públicas y Security Groups para ALB, ECS Fargate y RDS.
3. Registrar los secretos de RDS en AWS Secrets Manager.
4. Crear los buckets S3 (`<S3_BUCKET_EVIDENCIAS>` y `<S3_BUCKET_FRONTEND>`), el tópico de Amazon SNS (`<SNS_TOPIC_ARN>`) y la distribución de Amazon CloudFront.
5. Crear los roles IAM (`ecsTaskExecutionRole`, Task Role S3+SNS para `trazabilidad` y Task Role SNS para `red`).
6. Crear los 5 Log Groups en CloudWatch, las 5 Task Definitions, el ALB con reglas de enrutamiento por ruta y los 5 ECS Services en Fargate.

