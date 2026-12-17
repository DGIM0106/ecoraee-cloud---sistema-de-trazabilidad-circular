# Guía de Despliegue Local — EcoRAEE Cloud

Guía paso a paso para levantar todo el sistema **EcoRAEE Cloud** (SQL Server + 5 microservicios síncronos FastAPI + Frontend React/Vite) en tu máquina local con **Windows PowerShell**.

---

## 1. Requisitos previos

* **Docker Desktop** instalado y en ejecución.
* **Node.js 20+** y `npm` instalados (para el frontend).
* Puertos libres: `1433` (SQL Server), `8001`–`8005` (microservicios) y `3000` (frontend Vite).

---

## 2. Configurar variables de entorno

### 2.1 Backend (`backend/.env`)

Si aún no tienes `backend/.env`, copia la plantilla:

```powershell
Copy-Item backend\.env.example backend\.env
```

Asegúrate de que tu `backend/.env` tenga al menos esta configuración para desarrollo local:

```env
APP_ENV=local
LOCAL_DB_PASSWORD=TuPasswordFuerte#2026

# Permite el frontend en Vite (puerto 3000 y 5173)
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173

# URLs internas dentro de Docker Compose
AUTENTICAR_SERVICE_URL=http://autenticar:8001
CATALOGOS_SERVICE_URL=http://catalogos:8002
TRAZABILIDAD_SERVICE_URL=http://trazabilidad:8003
AUDITORIA_SERVICE_URL=http://auditoria:8005

# Amazon S3 (necesario solo si pruebas subida de evidencias o imágenes de productos)
AWS_REGION=us-east-1
AWS_BUCKET_EVIDENCIAS=
CLOUDFRONT_EVIDENCIAS_URL=

# Amazon SNS (opcional: dejar vacío para omitir notificaciones en local)
SNS_TOPIC_ARN=
```

> **Si vas a probar S3 o SNS real desde tu PC local**, agrega también tus credenciales temporales al final de `backend/.env` (nunca las subas a Git):
> ```env
> AWS_ACCESS_KEY_ID=tu_access_key
> AWS_SECRET_ACCESS_KEY=tu_secret_key
> AWS_SESSION_TOKEN=tu_session_token
> ```

### 2.2 Frontend (`frontend/.env`)

```powershell
Copy-Item frontend\.env.example frontend\.env
```

Con `frontend/.env.example` ya viene apuntando a los 5 microservicios locales (`http://localhost:8001` a `http://localhost:8005`).

---

## 3. Levantar el Backend (Docker Compose)

Desde la carpeta `backend`:

```powershell
cd backend
docker compose up --build -d
```

Verificar que los 6 contenedores (`sqlserver` + 5 microservicios) estén corriendo:

```powershell
docker compose ps
```

### Verificar salud (`/health`) de cada microservicio

```powershell
Invoke-RestMethod http://localhost:8001/health   # autenticar
Invoke-RestMethod http://localhost:8002/health   # catalogos
Invoke-RestMethod http://localhost:8003/health   # trazabilidad
Invoke-RestMethod http://localhost:8004/health   # red
Invoke-RestMethod http://localhost:8005/health   # auditoria
```

Todos deben responder `"status": "healthy"` y `"database": "connected"`. *(Si SQL Server recién inició, espera ~15–20 segundos y vuelve a probar.)*

---

## 4. Inicializar datos base (Seeds en orden del DAG)

Ejecuta los seeds **respetando este orden exacto** (solo la primera vez o cuando borres el volumen de BD):

```powershell
Invoke-RestMethod -Method Post http://localhost:8001/auth/seed
Invoke-RestMethod -Method Post http://localhost:8002/catalogos/seed
Invoke-RestMethod -Method Post http://localhost:8003/dispositivos/seed
Invoke-RestMethod -Method Post http://localhost:8004/red/seed
```

---

## 5. Levantar el Frontend (React + Vite)

Abre otra terminal en la raíz del proyecto:

```powershell
cd frontend
npm install --legacy-peer-deps
npm run dev
```

Abre en tu navegador:
* **Frontend:** `http://localhost:3000`
* **Swagger Docs por microservicio:**
  * Autenticar: `http://localhost:8001/docs`
  * Catálogos: `http://localhost:8002/docs`
  * Trazabilidad: `http://localhost:8003/docs`
  * Red Logística: `http://localhost:8004/docs`
  * Auditoría: `http://localhost:8005/docs`

### Usuarios iniciales para iniciar sesión

Al entrar a `http://localhost:3000`, la app muestra la pantalla de inicio de sesión con **correo y contraseña**. Los usuarios iniciales del seed tienen contraseña por defecto **`EcoRAEE2026*`** (puedes cambiarla con la variable `DEFAULT_SEED_PASSWORD` o crear nuevos usuarios desde el Panel Administrativo → **Usuarios**):

* `anthony.romo@ecoraee.ec` — Administrador del Sistema (`EcoRAEE2026*`)
* `carlos.mendoza@ecoraee.ec` — Técnico Clasificador (`EcoRAEE2026*`)
* `elena.valencia@ecoraee.ec` — Operador de Centro de Acopio (`EcoRAEE2026*`)
* `santiago.paredes@ecoraee.ec` — Coordinador Logístico de Flujo (`EcoRAEE2026*`)

Una vez autenticado, desde la barra lateral izquierda puedes alternar entre los 3 portales: **Panel Admin**, **Portal Generador** (`/portal-generador`) y **Portal Beneficiario / Vitrina Circular** (`/vitrina`).

---

## 6. Comandos útiles del día a día

### Ver logs en tiempo real

```powershell
cd backend
docker compose logs -f                 # Todos los servicios
docker compose logs -f catalogos       # Solo catálogos (ej. subida de imágenes S3)
docker compose logs -f trazabilidad    # Solo trazabilidad (evidencias S3 + SNS)
docker compose logs -f red             # Solo red logística (alertas + SNS)
```

### Reconstruir un solo microservicio tras editar código o `requirements.txt`

```powershell
cd backend
docker compose up --build -d catalogos
```

### Detener los contenedores (conservando los datos de SQL Server)

```powershell
cd backend
docker compose down
```

### Reiniciar desde cero (borra las bases de datos locales)

```powershell
cd backend
docker compose down -v
docker compose up --build -d
```

*(Después vuelve a correr los 4 comandos de `/seed` del paso 4.)*

### Verificar TypeScript y build del frontend antes de subir a S3/CloudFront

```powershell
cd frontend
npm run lint
npm run build
```

---

## 7. Probar en local conectado a Amazon RDS (`APP_ENV=aws`)

Si quieres correr los contenedores localmente pero apuntando a tu base de datos en **Amazon RDS**, edita `backend/.env`:

```env
APP_ENV=aws
AWS_DB_HOST=tu-instancia.xxxxxx.us-east-1.rds.amazonaws.com
AWS_DB_PORT=1433
AWS_DB_USER=admin
AWS_DB_PASSWORD=tu-password-rds
```

Y recrea los contenedores:

```powershell
cd backend
docker compose up -d --force-recreate
```

---

## 8. Problemas frecuentes y solución rápida

| Problema | Causa probable | Solución |
| --- | --- | --- |
| Error de CORS en el navegador | `CORS_ORIGINS` no incluye `http://localhost:3000` | Verifica `CORS_ORIGINS` en `backend/.env` y corre `docker compose up -d --force-recreate`. |
| `/health` devuelve `503` al arrancar | SQL Server aún está inicializando | Espera 15–20 segundos y repite la consulta a `/health`. |
| Error `502` al subir imagen en Catálogos o evidencia en Dispositivos | Falta `AWS_BUCKET_EVIDENCIAS` o credenciales AWS locales | Configura `AWS_BUCKET_EVIDENCIAS`, `AWS_REGION` y tus `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` en `backend/.env` y recrea el servicio. |
| `backend/.env` aparece en `git status` | Estaba trackeado antes en Git | Ejecuta una sola vez en la raíz: `git rm --cached backend/.env`. |
