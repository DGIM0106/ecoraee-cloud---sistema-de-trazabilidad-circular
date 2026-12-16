from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import Field
from dtos.dto_common import BaseDTO


class AuditoriaCreateDTO(BaseDTO):
    tabla_afectada: str = Field(..., min_length=1, max_length=60)
    tipo_operacion: str = Field(..., min_length=1, max_length=20)
    detalle: str = Field(..., min_length=1, max_length=500)
    id_usuario: Optional[UUID] = None


class AuditoriaResponseDTO(BaseDTO):
    id_auditoria: UUID
    fecha_accion: datetime
    tabla_afectada: str
    tipo_operacion: str
    detalle: str
    id_usuario: Optional[UUID] = None
    nombre_usuario: str = "Sistema"

