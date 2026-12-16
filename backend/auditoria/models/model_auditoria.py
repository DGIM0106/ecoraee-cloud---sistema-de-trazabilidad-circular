from datetime import datetime, timezone
from typing import Optional
from uuid import UUID, uuid4
from sqlmodel import SQLModel, Field


class ModelAuditoria(SQLModel, table=True):
    __tablename__ = "AUDITORIA"

    id_auditoria: UUID = Field(default_factory=uuid4, primary_key=True)
    fecha_accion: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    tabla_afectada: str = Field(max_length=60)
    tipo_operacion: str = Field(max_length=20)
    detalle: str = Field(max_length=500)
    id_usuario: Optional[UUID] = Field(default=None)

