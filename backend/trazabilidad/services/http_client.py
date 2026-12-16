import logging
import os
from typing import Any, Dict, List, Optional
from uuid import UUID
from fastapi import HTTPException, status
import requests

logger = logging.getLogger("ecoraee.trazabilidad.http")


def _timeout() -> float:
    return float(os.getenv("HTTP_TIMEOUT_SECONDS", "5"))


def _catalogos_url() -> str:
    return os.getenv("CATALOGOS_SERVICE_URL", "http://catalogos:8002").strip().rstrip("/")


def _autenticar_url() -> str:
    return os.getenv("AUTENTICAR_SERVICE_URL", "http://autenticar:8001").strip().rstrip("/")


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


def fetch_categoria_by_id(id_categoria: UUID) -> Optional[Dict[str, Any]]:
    return _get_json(
        f"{_catalogos_url()}/catalogos/categorias/{id_categoria}",
        "catalogos",
        allow_404=True,
    )


def fetch_objetos() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/objetos", "catalogos")


def fetch_objeto_by_id(id_objeto: UUID) -> Optional[Dict[str, Any]]:
    return _get_json(
        f"{_catalogos_url()}/catalogos/objetos/{id_objeto}",
        "catalogos",
        allow_404=True,
    )


def fetch_condiciones() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/condiciones", "catalogos")


def fetch_condicion_by_id(id_condicion: UUID) -> Optional[Dict[str, Any]]:
    return _get_json(
        f"{_catalogos_url()}/catalogos/condiciones/{id_condicion}",
        "catalogos",
        allow_404=True,
    )


def fetch_estados() -> List[Dict[str, Any]]:
    return _get_json(f"{_catalogos_url()}/catalogos/estados", "catalogos")


def fetch_usuarios() -> List[Dict[str, Any]]:
    return _get_json(f"{_autenticar_url()}/auth/users", "autenticar")


def fetch_usuario_by_id(id_usuario: UUID) -> Optional[Dict[str, Any]]:
    return _get_json(
        f"{_autenticar_url()}/auth/users/{id_usuario}",
        "autenticar",
        allow_404=True,
    )


def ajustar_inventario(
    id_centro: UUID,
    id_categoria: UUID,
    cantidad: int,
    id_usuario: Optional[UUID] = None,
) -> None:
    payload = {
        "id_centro": str(id_centro),
        "id_categoria": str(id_categoria),
        "cantidad": cantidad,
        "id_usuario": str(id_usuario) if id_usuario else None,
    }
    try:
        response = requests.post(
            f"{_catalogos_url()}/catalogos/inventario/ajuste",
            json=payload,
            timeout=_timeout(),
        )
        if response.status_code >= 400:
            logger.warning(
                "Error al ajustar inventario en catalogos (%s): %s",
                response.status_code,
                response.text[:200],
            )
    except requests.RequestException as exc:
        logger.warning("No se pudo ajustar inventario en catalogos: %s", exc)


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
        response = requests.post(
            f"{base_url}/auditoria/", json=payload, timeout=_timeout()
        )
        if response.status_code >= 400:
            logger.warning(
                "Auditoria respondio %s: %s", response.status_code, response.text[:200]
            )
    except requests.RequestException as exc:
        logger.warning("No se pudo registrar auditoria remota: %s", exc)

