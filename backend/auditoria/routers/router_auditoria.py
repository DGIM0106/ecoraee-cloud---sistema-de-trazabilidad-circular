from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Query, status
from sqlmodel import desc, select
from MyDBContext import SessionDep
from models.model_auditoria import ModelAuditoria
from dtos.dto_auditoria import AuditoriaCreateDTO, AuditoriaResponseDTO

auditoria = APIRouter(prefix="/auditoria", tags=["Auditoría"])


@auditoria.get("/", response_model=List[AuditoriaResponseDTO])
def listar_auditoria(
    session: SessionDep,
    limit: int = Query(default=25, ge=1, le=500),
):
    registros = session.exec(
        select(ModelAuditoria).order_by(desc(ModelAuditoria.fecha_accion)).limit(limit)
    ).all()
    return [
        AuditoriaResponseDTO(
            id_auditoria=r.id_auditoria,
            fecha_accion=r.fecha_accion,
            tabla_afectada=r.tabla_afectada,
            tipo_operacion=r.tipo_operacion,
            detalle=r.detalle,
            id_usuario=r.id_usuario,
            nombre_usuario="Sistema",
        )
        for r in registros
    ]


@auditoria.post("/", status_code=status.HTTP_201_CREATED, response_model=AuditoriaResponseDTO)
def registrar_auditoria(data: AuditoriaCreateDTO, session: SessionDep):
    registro = ModelAuditoria(
        fecha_accion=datetime.now(timezone.utc),
        tabla_afectada=data.tabla_afectada[:60],
        tipo_operacion=data.tipo_operacion[:20],
        detalle=data.detalle[:500],
        id_usuario=data.id_usuario,
    )
    session.add(registro)
    session.commit()
    session.refresh(registro)
    return AuditoriaResponseDTO(
        id_auditoria=registro.id_auditoria,
        fecha_accion=registro.fecha_accion,
        tabla_afectada=registro.tabla_afectada,
        tipo_operacion=registro.tipo_operacion,
        detalle=registro.detalle,
        id_usuario=registro.id_usuario,
        nombre_usuario="Sistema",
    )

