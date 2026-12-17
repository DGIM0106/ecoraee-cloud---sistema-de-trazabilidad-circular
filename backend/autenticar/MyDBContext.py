import logging
import os
import re
import time
from typing import Annotated, Optional
from urllib.parse import quote_plus
from dotenv import load_dotenv
from fastapi import Depends
from sqlalchemy.engine import URL, make_url
from sqlmodel import SQLModel, Session, create_engine, text

load_dotenv()

logger = logging.getLogger("ecoraee.autenticar.db")

DEFAULT_DB_NAME = "EcoRAEE_Autenticar_DB"
DB_NAME_PATTERN = re.compile(r"^[A-Za-z0-9_]+$")


def get_app_env() -> str:
    raw = os.getenv("APP_ENV", os.getenv("ENVIRONMENT", "local")).strip().lower()
    if raw in ("aws", "prod", "production"):
        return "aws"
    return "local"


def get_database_name() -> str:
    return (
        os.getenv("DB_NAME", "").strip()
        or os.getenv("AUTENTICAR_DB_NAME", "").strip()
        or DEFAULT_DB_NAME
    )


def _build_mssql_url(host: str, port: str, db_name: str, user: str, password: str) -> str:
    driver = os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server").strip()
    encrypt = os.getenv("DB_ENCRYPT", "yes").strip()
    trust_cert = os.getenv("DB_TRUST_SERVER_CERTIFICATE", "yes").strip()
    return (
        f"mssql+pyodbc://{quote_plus(user)}:{quote_plus(password)}@{host}:{port}/{db_name}"
        f"?driver={quote_plus(driver)}&Encrypt={encrypt}&TrustServerCertificate={trust_cert}"
    )


def build_database_url() -> URL:
    app_env = get_app_env()
    db_name = get_database_name()

    if app_env == "local":
        local_direct = os.getenv("LOCAL_DATABASE_URL", "").strip()
        if local_direct:
            url = make_url(local_direct)
            if url.drivername.startswith("mssql"):
                return url.set(database=db_name)
            return url

        host = os.getenv("LOCAL_DB_HOST", "sqlserver").strip()
        port = os.getenv("LOCAL_DB_PORT", "1433").strip()
        user = os.getenv("LOCAL_DB_USER", "sa").strip()
        password = (
            os.getenv("LOCAL_DB_PASSWORD", "").strip()
            or os.getenv("LOCAL_MSSQL_SA_PASSWORD", "").strip()
        )
        if not password:
            raise RuntimeError(
                "Configuracion local SQL Server incompleta. Define LOCAL_DB_PASSWORD o LOCAL_DATABASE_URL en .env."
            )
        return make_url(_build_mssql_url(host, port, db_name, user, password))

    aws_direct = (
        os.getenv("AWS_DATABASE_URL", "").strip()
        or os.getenv("DATABASE_URL", "").strip()
    )
    if aws_direct:
        url = make_url(aws_direct)
        if url.drivername.startswith("mssql"):
            return url.set(database=db_name)
        return url

    host = os.getenv("AWS_DB_HOST", os.getenv("DB_HOST", "")).strip()
    port = os.getenv("AWS_DB_PORT", os.getenv("DB_PORT", "1433")).strip()
    user = os.getenv("AWS_DB_USER", os.getenv("DB_USER", "")).strip()
    password = os.getenv("AWS_DB_PASSWORD", os.getenv("DB_PASSWORD", "")).strip()

    if not host or not user:
        raise RuntimeError(
            "Configuracion AWS RDS incompleta. Define DATABASE_URL/AWS_DATABASE_URL o AWS_DB_HOST/AWS_DB_USER/AWS_DB_PASSWORD."
        )

    return make_url(_build_mssql_url(host, port, db_name, user, password))


def create_db_engine():
    db_url = build_database_url()
    echo = os.getenv("DB_ECHO", "false").lower() == "true"

    if db_url.drivername.startswith("sqlite"):
        return create_engine(
            db_url,
            echo=echo,
            connect_args={"check_same_thread": False},
        )

    return create_engine(
        db_url,
        echo=echo,
        pool_pre_ping=True,
        pool_size=int(os.getenv("DB_POOL_SIZE", "5")),
        max_overflow=int(os.getenv("DB_MAX_OVERFLOW", "10")),
        pool_recycle=int(os.getenv("DB_POOL_RECYCLE", "1800")),
    )


engine = create_db_engine()


def ensure_database_exists() -> None:
    if os.getenv("DB_AUTO_CREATE_DATABASE", "true").lower() != "true":
        return

    db_url = build_database_url()
    if not db_url.drivername.startswith("mssql"):
        return

    db_name = db_url.database
    if not db_name or not DB_NAME_PATTERN.match(db_name):
        raise ValueError(f"Nombre de base de datos invalido: '{db_name}'")

    master_url = db_url.set(database="master")
    master_engine = create_engine(
        master_url,
        isolation_level="AUTOCOMMIT",
        pool_pre_ping=True,
    )
    try:
        with master_engine.connect() as conn:
            conn.execute(
                text(
                    f"IF DB_ID(N'{db_name}') IS NULL BEGIN CREATE DATABASE [{db_name}]; END"
                )
            )
    finally:
        master_engine.dispose()


def create_all_tables() -> None:
    retries = int(os.getenv("DB_STARTUP_RETRIES", "10" if get_app_env() == "local" else "5"))
    delay = float(os.getenv("DB_STARTUP_RETRY_DELAY", "3"))
    last_error: Optional[Exception] = None

    for attempt in range(1, max(1, retries) + 1):
        try:
            ensure_database_exists()
            SQLModel.metadata.create_all(engine)
            if build_database_url().drivername.startswith("mssql"):
                with engine.begin() as conn:
                    conn.execute(
                        text(
                            "IF COL_LENGTH('USUARIO', 'password_hash') IS NULL "
                            "BEGIN ALTER TABLE [USUARIO] ADD [password_hash] NVARCHAR(255) NULL; END"
                        )
                    )
            return
        except Exception as exc:
            last_error = exc
            if attempt < retries:
                logger.warning(
                    "Esperando SQL Server (intento %s/%s, bd=%s): %s",
                    attempt,
                    retries,
                    get_database_name(),
                    exc,
                )
                time.sleep(delay)

    if last_error is not None:
        raise last_error


def check_db_connection() -> tuple[bool, Optional[str]]:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True, None
    except Exception as exc:
        return False, str(exc)


def get_session():
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]
