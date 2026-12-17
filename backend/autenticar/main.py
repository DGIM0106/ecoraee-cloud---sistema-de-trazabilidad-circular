import logging
import os
from dotenv import load_dotenv
from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import models  # noqa: F401
from MyDBContext import check_db_connection, create_all_tables, get_app_env, get_database_name
from routers import router_users
from services.seed_service import seed_initial_data

load_dotenv()

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("ecoraee.autenticar")

app = FastAPI(
    title="EcoRAEE Cloud - Microservicio de Autenticación y Usuarios",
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


app.include_router(router_users.auth)


@app.get("/")
def root():
    return {
        "servicio": "autenticar",
        "environment": get_app_env(),
        "database_name": get_database_name(),
        "sistema": "EcoRAEE Cloud API",
        "version": "2.0.0",
        "estado": "Operativo",
    }


@app.post("/seed", tags=["Inicialización"])
@app.post("/auth/seed", tags=["Inicialización"])
def inicializar_datos_base():
    seed_initial_data()
    return {"message": "Roles, organizaciones y usuarios iniciales verificados / creados correctamente."}


@app.get("/health")
def health_check():
    db_ok, db_error = check_db_connection()
    payload = {
        "servicio": "autenticar",
        "environment": get_app_env(),
        "database_name": get_database_name(),
        "status": "healthy" if db_ok else "unhealthy",
        "database": "connected" if db_ok else "error",
        "database_error": db_error,
    }
    if not db_ok:
        return JSONResponse(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, content=payload)
    return payload


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", os.getenv("AUTENTICAR_PORT", "8001")))
    uvicorn.run("main:app", host="0.0.0.0", port=port)

