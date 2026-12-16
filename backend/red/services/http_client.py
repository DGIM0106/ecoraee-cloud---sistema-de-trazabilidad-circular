import logging
import os
from typing import Any, Dict, List, Optional
from uuid import UUID
from fastapi import HTTPException, status
import requests

logger = logging.getLogger("ecoraee.red.http")


def _timeout() -> float:
    return float(os.getenv("HTTP_TIMEOUT_SECONDS", "5"))


def _catalogos_url() -> str:
    return os.getenv("CATALOGOS_SERVICE_URL", "http://catalogos:8002").strip().rstrip("/")


def _trazabilidad_url() -> str:
    return os.getenv("TRAZABILIDAD_SERVICE_URL", "http://trazabilidad:8003").strip().rstrip("/")


def _autenticar_url() -> str:
    return os.getenv("AUTENTICAR_SERVICE_URL", "http://autenticar:8001").strip().rstrip("/")


def _auditoria_url() -> str:
    return os.getenv("AUDITORIA_SERVICE_URL", "http://auditoria:8005").strip().rstrip("/")


def _get_json(url: str, service_name: str, allow_404: bool = False) -> Any:
    try:
        response = requests.get(url, timeout=_timeout())
    except requests.RequestException as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"No se pudo comunicar con el microservicio '{service_name}': {exc}",
        ) from exc

    if allow_404 and response.status_code == 404:
        return None
    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error {response.status_code} al consultar '{service_name}'.",
        )
    return response.json()


def fetch_centros() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/centros", "catalogos")


def fetch_centro_by_id(id_centro: UUID) -> Optional[Dict[str, Any]]:
    return _get_json(
        f"{_catalogos_url()}/catalogos/centros/{id_centro}",
        "catalogos",
        allow_404=True,
    )


def fetch_categorias() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/categorias", "catalogos")


def fetch_objetos() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/objetos", "catalogos")


def fetch_estados() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/estados", "catalogos")


def fetch_inventario() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/inventario", "catalogos")


def fetch_resumen_trazabilidad() -> Dict[str, Any]:
    return _get_json(
        f"{_trazabilidad_url()}/dispositivos/resumen/dashboard", "trazabilidad"
    )


def fetch_usuarios() -> List[Dict[str, Any]]:
    try:
        return _get_json(f"{_autenticar_url()}/auth/users", "autenticar")
    except HTTPException as exc:
        logger.warning("No se pudo obtener usuarios desde autenticar: %s", exc.detail)
        return []


def fetch_auditoria(limit: int = 25) -> List[Dict[str, Any]]:
    try:
        return _get_json(
            f"{_auditoria_url()}/auditoria/?limit={limit}", "auditoria"
        )
    except HTTPException as exc:
        logger.warning("No se pudo obtener auditoria desde auditoria: %s", exc.detail)
        return []

