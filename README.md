EcoRAEE Cloud — Sistema de Trazabilidad Circular de RAEEPlataforma web y arquitectura de microservicios para la gestión, trazabilidad de extremo a extremo y optimización logística de Residuos de Aparatos Eléctricos y Electrónicos (RAEE) bajo el enfoque de economía circular (Reutilización > Reacondicionamiento > Reciclaje > Disposición Final).Arquitectura GeneralEl sistema sigue un enfoque Cloud-Native desacoplado en 5 microservicios independientes con patrón Database-per-Service (una base de datos aislada en SQL Server por cada servicio) y un Frontend SPA en React que enruta las peticiones según el prefijo de cada módulo.[Frontend React + Vite :3000]
        │
        ├── /auth         ──► autenticar   (:8001) ──► EcoRAEE_Autenticar_DB
        ├── /catalogos    ──► catalogos    (:8002) ──► EcoRAEE_Catalogos_DB
        ├── /solicitudes  ──► trazabilidad (:8003) ──► EcoRAEE_Trazabilidad_DB ──► Amazon S3 (Evidencias)
        ├── /dispositivos ──► trazabilidad (:8003)
        ├── /red          ──► red          (:8004) ──► EcoRAEE_Red_DB
        └── /auditoria    ──► auditoria    (:8005) ──► EcoRAEE_Auditoria_DB
Stack TecnológicoCapaTecnologíasFrontendReact, TypeScript, Vite, Tailwind CSS, Axios, Lucide IconsBackendPython, FastAPI, Uvicorn, Pydantic (DTOs), SQLAlchemy, pyodbc (ODBC Driver 17)Base de DatosMicrosoft SQL Server (Docker local / Amazon RDS en producción)AlmacenamientoAmazon S3 (boto3) para evidencias digitales (PDF, JPG, PNG, DOCX)Contenedores / CloudDocker & Docker Compose, preparado para Amazon ECS Fargate y CloudFrontMicroservicios del BackendMicroservicioPuertoPrefijos APIResponsabilidad Principalautenticar8001/authGestión de usuarios, organizaciones (validación de RUC ecuatoriano de 13 dígitos), roles y control de acceso RBAC.catalogos8002/catalogosCatálogos maestros controlados: categorías RAEE, objetos permitidos, centros, tipos de centro, condiciones físicas, estados e inventario atómico por centro y categoría.trazabilidad8003/solicitudes, /dispositivosCiclo de vida completo del equipo: solicitudes de recolección, lotes, registro de dispositivos, historial de estados, evaluación técnica, transferencias entre centros, cierre de tratamiento y carga de evidencias a S3.red8004/redModelado de red logística (nodos y rutas dirigidas), simulación de Flujo Máximo y Corte Mínimo (Edmonds-Karp) para detectar cuellos de botella, gestión de alertas operativas y consolidación del Dashboard.auditoria8005/auditoriaRegistro centralizado e inmutable de eventos y operaciones realizadas por los usuarios en todos los módulos.Módulos y Portales del FrontendLa interfaz cuenta con una barra lateral fija y soporta 3 vistas según el rol del actor activo:Panel Administrativo / Operativo (Administrador, Operador, Técnico Clasificador, Coordinador Logístico)Inicio (/): KPIs en tiempo real, distribución por estrategia circular, tablas analíticas, dispositivos pendientes de evaluación, alertas activas y actividad reciente.Catálogos (/catalogos): CRUD de categorías y objetos RAEE permitidos, con carga de imágenes por producto.Dispositivos (/dispositivos): Registro de equipos, evaluación técnica, transferencias entre centros, cierre de ciclo con evidencia digital y consulta de línea de tiempo completa.Logística (/logistica): Vista en pestañas para Solicitudes y Lotes, Inventario por centro/categoría y Centros y Transferencias.Red Logística (/red-flujo): Simulador de flujo máximo por escenarios (1.0x, 1.35x, 0.70x), detección de rutas saturadas, administración de nodos/rutas y mapa integrado de Google Maps.Usuarios (/usuarios): Directorio de usuarios, organizaciones y matriz de roles.Portal Generador (/portal-generador): Vista simplificada para que ciudadanos o empresas registren solicitudes de recolección de equipos RAEE y consulten su estado.Portal Beneficiario / Vitrina Circular (/vitrina): Catálogo visual en tarjetas de equipos clasificados para Reutilización o Reacondicionamiento, con imagen, diagnóstico técnico y estado.Reglas de Negocio ImplementadasIntegridad de catálogos: Solo se pueden registrar dispositivos asociados a categorías y objetos previamente creados en catalogos.Control RBAC en evaluaciones: Únicamente usuarios con rol de Técnico Clasificador o Administrador pueden emitir o editar diagnósticos técnicos (error 403 para otros roles).Validación de transferencias: No se permiten transferencias donde el centro de origen y destino sean iguales; al marcarse como Entregado, se actualiza automáticamente el stock en ambos centros.Coherencia en cierre de ciclo: Los equipos clasificados como Disposición Final no pueden cerrarse con destinos de donación o reutilización.Trazabilidad documental: El cierre de ciclo soporta carga de evidencias digitales (PDF, JPG, PNG, DOCX) hacia Amazon S3.Guía de Ejecución LocalRequisitos previosDocker Desktop (en ejecución)Node.js 18+ y npm1. Levantar el Backend (SQL Server + 5 Microservicios)Desde la carpeta backend/:cd backend
docker compose up -d --build
Verifica que los contenedores estén activos con docker compose ps.2. Cargar datos iniciales (Seed)Ejecuta los endpoints de inicialización para crear roles, organizaciones, catálogos, un lote/dispositivo inicial y la red logística:curl.exe -X POST http://localhost:8001/seed
curl.exe -X POST http://localhost:8002/seed
curl.exe -X POST http://localhost:8003/seed
curl.exe -X POST http://localhost:8004/seed
3. Levantar el FrontendDesde la carpeta frontend/:cd ..\frontend
cp .env.example .env
npm install --legacy-peer-deps
npm run dev
Abre la aplicación en tu navegador en: http://localhost:3000/Estructura del Repositorioecoraee-cloud---sistema-de-trazabilidad-circular/
├── backend/
│   ├── docker-compose.yml
│   ├── services/
│   │   ├── autenticar/      # Puerto 8001
│   │   ├── catalogos/       # Puerto 8002
│   │   ├── trazabilidad/    # Puerto 8003
│   │   ├── red/             # Puerto 8004
│   │   └── auditoria/       # Puerto 8005
│   └── ...
└── frontend/
    ├── src/
    │   ├── api/             # Cliente Axios y enrutamiento por microservicio
    │   ├── components/      # Átomos, moléculas y barra lateral (NavBar)
    │   ├── context/         # AuthContext (sesión, usuarios y portal activo)
    │   ├── pages/           # Vistas del sistema y portales por rol
    │   ├── types/           # Contratos TypeScript (DTOs y UUIDs)
    │   └── utils/           # Helpers (imágenes de catálogo)
    └── package.json
Despliegue Objetivo en AWSCómputo: Contenedores Docker ejecutándose en Amazon ECS Fargate (evitando limitaciones de cold starts y drivers ODBC nativos de SQL Server en funciones serverless).Base de datos: Amazon RDS for SQL Server.Archivos: Amazon S3 para certificados y evidencias de cierre de ciclo.Frontend: Build estático de Vite alojado en Amazon S3 + Amazon CloudFront.
