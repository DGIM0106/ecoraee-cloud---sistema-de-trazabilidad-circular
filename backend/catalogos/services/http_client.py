import logging
import os
from typing import Any, Dict, List, Optional
from uuid import UUID
import requests

logger = logging.getLogger("ecoraee.catalogos.http")


def _timeout() -> float:
    return float(os.getenv("HTTP_TIMEOUT_SECONDS", "5"))


def fetch_organizaciones() -> List[Dict[str, Any]]:
    base_url = os.getenv("AUTENTICAR_SERVICE_URL", "").strip().rstrip("/")
    if not base_url:
        return []
    try:
        response = requests.get(f"{base_url}/auth/organizaciones", timeout=_timeout())
        response.raise_for_status()
        return response.json()
    except requests.RequestException as exc:
        logger.warning("No se pudo obtener organizaciones desde autenticar: %s", exc)
        return []


def fetch_roles() -> List[Dict[str, Any]]:
    base_url = os.getenv("AUTENTICAR_SERVICE_URL", "").strip().rstrip("/")
    if not base_url:
        return []
    try:
        response = requests.get(f"{base_url}/auth/roles", timeout=_timeout())
        response.raise_for_status()
        return response.json()
    except requests.RequestException as exc:
        logger.warning("No se pudo obtener roles desde autenticar: %s", exc)
        return []


def registrar_auditoria(
    tabla_afectada: str,
    tipo_operacion: str,
    detalle: str,
    id_usuario: Optional[UUID] = None,
) -> None:
    base_url = os.getenv("AUDITORIA_SERVICE_URL", "").strip().rstrip("/")
    if not base_url:
        return
    payload = {
        "tabla_afectada": tabla_afectada[:60],
        "tipo_operacion": tipo_operacion[:20],
        "detalle": detalle[:500],
        "id_usuario": str(id_usuario) if id_usuario else None,
    }
    try:
        response = requests.post(f"{base_url}/auditoria/", json=payload, timeout=_timeout())
        if response.status_code >= 400:
            logger.warning(
                "Auditoria respondio %s: %s", response.status_code, response.text[:200]
            )
    except requests.RequestException as exc:
        logger.warning("No se pudo registrar auditoria remota: %s", exc)

