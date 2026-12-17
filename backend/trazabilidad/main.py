import logging
import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import models  # noqa: F401
from MyDBContext import check_db_connection, create_all_tables, get_app_env, get_database_name
from routers import router_dispositivos, router_solicitudes
from services.s3_service import get_storage_status
from services.seed_service import seed_initial_data
from services.sns_service import get_sns_status

load_dotenv()

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("ecoraee.trazabilidad")

app = FastAPI(
    title="EcoRAEE Cloud - Microservicio de Trazabilidad RAEE",
    version="2.0.0",
)

raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
)
allow_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
if "*" in allow_origins:
    allow_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials="*" not in allow_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    if os.getenv("DB_AUTO_CREATE_TABLES", "true").lower() == "true":
        try:
            create_all_tables()
        except Exception as exc:
            logger.warning("No se pudieron verificar/crear las tablas al iniciar: %s", exc)


app.include_router(router_solicitudes.solicitudes)
app.include_router(router_dispositivos.dispositivos)


@app.get("/")
def root():
    return {
        "servicio": "trazabilidad",
        "environment": get_app_env(),
        "database_name": get_database_name(),
        "sistema": "EcoRAEE Cloud API",
        "version": "2.0.0",
        "almacenamiento": get_storage_status(),
        "notificaciones_sns": get_sns_status(),
        "estado": "Operativo",
    }


@app.post("/seed", tags=["Inicialización"])
@app.post("/dispositivos/seed", tags=["Inicialización"])
def inicializar_datos_base():
    try:
        seed_initial_data()
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {"message": "Solicitud, lote y dispositivo inicial verificados / creados correctamente."}


@app.get("/health")
def health_check():
    db_ok, db_error = check_db_connection()
    payload = {
        "servicio": "trazabilidad",
        "environment": get_app_env(),
        "database_name": get_database_name(),
        "status": "healthy" if db_ok else "unhealthy",
        "database": "connected" if db_ok else "error",
        "database_error": db_error,
        "storage": get_storage_status(),
        "sns": get_sns_status(),
    }
    if not db_ok:
        return JSONResponse(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, content=payload)
    return payload


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", os.getenv("TRAZABILIDAD_PORT", "8003")))
    uvicorn.run("main:app", host="0.0.0.0", port=port)

