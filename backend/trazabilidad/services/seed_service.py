from datetime import datetime, timezone
from uuid import UUID
from sqlmodel import Session, select
from MyDBContext import engine
from models.model_traceability import (
    ModelSolicitud,
    ModelLote,
    ModelDispositivo,
    ModelHistorialEstados,
)
from services.http_client import fetch_centros, fetch_estados, fetch_objetos


def seed_initial_data() -> None:
    with Session(engine) as session:
        if session.exec(select(ModelSolicitud)).first() is not None:
            return

        centros = fetch_centros()
        objetos = fetch_objetos()
        estados = fetch_estados()

        if not centros or not objetos or not estados:
            raise RuntimeError(
                "Catálogos base no disponibles. Ejecuta POST /seed en el microservicio 'catalogos' primero."
            )

        centro_norte = next(
            (c for c in centros if c.get("codigo_centro") == "C-NOR-01"), centros[0]
        )
        obj_laptop = next(
            (o for o in objetos if o.get("codigo_objeto") == "OBJ-LAP-DELL7490"),
            objetos[0],
        )
        estado_1 = next((e for e in estados if e.get("orden") == 1), estados[0])

        sol_1 = ModelSolicitud(
            codigo_solicitud="SOL-2026-001",
            fecha_solicitud=datetime.now(timezone.utc),
            estado_recoleccion="En Recoleccion",
            id_centro=UUID(str(centro_norte["id_centro"])),
        )
        session.add(sol_1)
        session.flush()

        lote_1 = ModelLote(
            codigo_lote="LOT-2026-01",
            fecha_creacion=datetime.now(timezone.utc),
            id_solicitud=sol_1.id_solicitud,
        )
        session.add(lote_1)
        session.flush()

        disp_1 = ModelDispositivo(
            num_serie="SN-DELL-7490-001",
            id_objeto=UUID(str(obj_laptop["id_objeto"])),
            id_categoria=UUID(str(obj_laptop["id_categoria"])),
            id_lote=lote_1.id_lote,
        )
        session.add(disp_1)
        session.flush()

        session.add(
            ModelHistorialEstados(
                id_dispositivo=disp_1.id_dispositivo,
                id_secuencia=1,
                id_estado=UUID(str(estado_1["id_estado"])),
                fecha_cambio=datetime.now(timezone.utc),
                observacion="Ingreso inicial de equipo desde catálogo de BD",
            )
        )
        session.commit()

