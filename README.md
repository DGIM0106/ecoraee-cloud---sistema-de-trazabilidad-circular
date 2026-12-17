# EcoRAEE Cloud

Plataforma web y arquitectura de microservicios para la gestión, trazabilidad integral y optimización logística de **Residuos de Aparatos Eléctricos y Electrónicos (RAEE)** bajo un enfoque de economía circular.

---

## Arquitectura del Sistema

El sistema está compuesto por un frontend modular (**SPA en React + TypeScript**) y un backend distribuido en **5 microservicios independientes** desarrollados en **FastAPI (Python)** con persistencia en **SQL Server** (`pyodbc` / ODBC Driver 17) y almacenamiento de evidencias en **Amazon S3**.

La arquitectura está contenerizada con **Docker** y diseñada para desplegarse en **AWS** (**ECS Fargate**, **Amazon RDS for SQL Server** y **Amazon S3**).

### Microservicios del Backend

| Microservicio | Puerto Local | Prefijo API | Base de Datos | Responsabilidad Principal |
| :--- | :---: | :--- | :--- | :--- |
| **Autenticar** | `8001` | `/auth` | `EcoRAEE_Autenticar_DB` | Gestión de usuarios, organizaciones (validación RUC de 13 dígitos), roles y control de acceso **RBAC**. |
| **Catálogos** | `8002` | `/catalogos` | `EcoRAEE_Catalogos_DB` | Categorías RAEE, objetos permitidos, centros de acopio, condiciones físicas, estados e inventario. |
| **Trazabilidad** | `8003` | `/solicitudes`, `/dispositivos` | `EcoRAEE_Trazabilidad_DB` | Solicitudes de recolección, lotes, ciclo de vida de equipos, evaluaciones técnicas, transferencias, cierre y evidencias en S3. |
| **Red** | `8004` | `/red` | `EcoRAEE_Red_DB` | Grafo logístico (nodos y rutas), simulación de flujo máximo y corte mínimo (**Edmonds-Karp**), alertas operativas y dashboard consolidado. |
| **Auditoría** | `8005` | `/auditoria` | `EcoRAEE_Auditoria_DB` | Registro centralizado de eventos, cambios y operaciones realizadas por los usuarios. |

---

## Módulos y Portales del Frontend

El frontend está construido con **React, TypeScript, Vite y Tailwind CSS**, con navegación lateral fija y vistas adaptadas según el rol del usuario:

### 1. Panel Administrativo / Operativo
* **Inicio (`/`):** KPIs en tiempo real, distribución por estrategia circular (*Reutilización, Reacondicionamiento, Reciclaje, Disposición Final*), equipos pendientes de evaluación, gestión de alertas operativas y actividad reciente.
* **Catálogos (`/catalogos`):** Administración de categorías y objetos RAEE permitidos, con carga de imágenes por producto (almacenadas en `localStorage`).
* **Dispositivos (`/dispositivos`):** Control completo del ciclo de vida de cada equipo: registro por número de serie, línea de tiempo de estados, evaluación técnica, transferencias entre centros y cierre con carga de evidencia digital (`PDF`, `JPG`, `PNG`, `DOCX`).
* **Logística (`/logistica`):** Organizado en 3 pestañas: *Solicitudes y Lotes*, *Inventario por Centro y Categoría* y *Centros y Transferencias*.
* **Red Logística (`/red-flujo`):** Gestión de nodos y rutas, simulador de capacidad de flujo (**Edmonds-Karp**) con detección de cuellos de botella y mapa interactivo de **Google Maps**.
* **Usuarios (`/usuarios`):** Directorio de usuarios, registro de organizaciones y matriz de roles RBAC.

### 2. Portal Generador (`/portal-generador`)
Vista enfocada en ciudadanos o empresas que entregan equipos RAEE. Permite registrar nuevas solicitudes de recolección seleccionando el centro de acopio y consultar el estado de sus solicitudes.

### 3. Portal Beneficiario — Vitrina Circular (`/vitrina`)
Catálogo visual en tarjetas para entidades beneficiarias que reciben equipos. Muestra los dispositivos clasificados para **Reutilización** o **Reacondicionamiento** con imagen, marca, modelo, diagnóstico técnico y estado.

---

## Reglas de Negocio Clave

* **Catálogo controlado:** Todo dispositivo registrado debe asociarse a una categoría y un objeto previamente existentes en el catálogo maestro.
* **Control de acceso (RBAC):** Las evaluaciones técnicas están restringidas a perfiles autorizados (*Técnico Clasificador* o *Administrador del Sistema*).
* **Integridad logística:** No se permiten transferencias donde el centro de origen sea igual al centro de destino; al marcar una entrega, el inventario se actualiza automáticamente.
* **Evidencias de cierre:** El cierre de trazabilidad soporta carga de documentos o fotografías hacia **Amazon S3** (con respaldo local en desarrollo).
* **Optimización de red:** El algoritmo **Edmonds-Karp** calcula la capacidad máxima de traslado (en toneladas por periodo) y señala las rutas saturadas del corte mínimo (*Min-Cut*).

---

## Estructura del Proyecto

```text
ecoraee-cloud---sistema-de-trazabilidad-circular/
├── backend/
│   ├── docker-compose.yml
│   ├── .env.example
│   └── services/
│       ├── autenticar/
│       ├── catalogos/
│       ├── trazabilidad/
│       ├── red/
│       └── auditoria/
└── frontend/
    ├── .env.example
    ├── package.json
    └── src/
        ├── api/            # Cliente Axios y enrutamiento por prefijo a microservicios
        ├── components/     # Átomos, moléculas y barra lateral (NavBar)
        ├── context/        # Estado de autenticación y selector de portales
        ├── pages/          # Pantallas principales y portales por rol
        ├── types/          # Contratos TypeScript / DTOs
        └── utils/          # Gestión de imágenes del catálogo
```

---

## Instalación y Ejecución Local

### Requisitos previos
* **Docker Desktop** (con Docker Compose)
* **Node.js 18+** y **npm**

### 1. Levantar el Backend (Docker)
Desde la carpeta `backend/`:

```bash
cd backend
cp .env.example .env
docker compose up -d --build
```

Una vez que los contenedores estén activos, carga los datos iniciales (*seed*) en los microservicios:

```bash
curl -X POST http://localhost:8001/seed
curl -X POST http://localhost:8002/seed
curl -X POST http://localhost:8003/seed
curl -X POST http://localhost:8004/seed
```

*(En PowerShell de Windows usa `curl.exe` en lugar de `curl`).*

### 2. Levantar el Frontend (Vite)
En otra terminal, desde la carpeta `frontend/`:

```bash
cd frontend
cp .env.example .env
npm install --legacy-peer-deps
npm run dev
```

Abre la aplicación en tu navegador en: **`http://localhost:3000`**

---

## Variables de Entorno

### Frontend (`frontend/.env`)
```env
VITE_AUTH_API_URL=http://localhost:8001
VITE_CATALOGOS_API_URL=http://localhost:8002
VITE_TRAZABILIDAD_API_URL=http://localhost:8003
VITE_RED_API_URL=http://localhost:8004
VITE_AUDITORIA_API_URL=http://localhost:8005
```

*(En producción, puedes definir únicamente `VITE_API_URL` apuntando al Application Load Balancer o API Gateway).*

---

## Tecnologías Utilizadas

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Axios, Lucide React
* **Backend:** Python, FastAPI, Uvicorn, SQLAlchemy, PyODBC, Boto3
* **Base de Datos:** Microsoft SQL Server (local en Docker / Amazon RDS en AWS)
* **Infraestructura y Cloud:** Docker, Docker Compose, Amazon ECS Fargate, Amazon S3
