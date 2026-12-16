from decimal import Decimal
from uuid import UUID
from sqlmodel import Session, select
from MyDBContext import engine
from models.model_network import ModelArista, ModelNodo
from services.http_client import fetch_centros


def seed_initial_data() -> None:
    with Session(engine) as session:
        if session.exec(select(ModelNodo)).first() is not None:
            return

        centros = fetch_centros()
        if not centros:
            raise RuntimeError(
                "Centros no disponibles. Ejecuta POST /seed en el microservicio 'catalogos' primero."
            )

        by_code = {c["codigo_centro"]: UUID(str(c["id_centro"])) for c in centros}
        ordered_ids = [UUID(str(c["id_centro"])) for c in centros]

        def pick(code: str, fallback_idx: int):
            if code in by_code:
                return by_code[code]
            return ordered_ids[fallback_idx] if fallback_idx < len(ordered_ids) else None

        n1 = ModelNodo(id_centro=pick("C-NOR-01", 0), tipo_nodo="ORIGEN_ACOPIO", capacidad_nodo=Decimal("45.00"))
        n2 = ModelNodo(id_centro=pick("C-SUR-02", 1), tipo_nodo="ORIGEN_ACOPIO", capacidad_nodo=Decimal("50.00"))
        n3 = ModelNodo(id_centro=pick("C-CLA-03", 2), tipo_nodo="INTERMEDIO_CLASIFICACION", capacidad_nodo=Decimal("75.00"))
        n4 = ModelNodo(id_centro=pick("T-REA-04", 3), tipo_nodo="SUMIDERO_CIRCULAR", capacidad_nodo=Decimal("30.00"))
        n5 = ModelNodo(id_centro=pick("P-REC-05", 4), tipo_nodo="SUMIDERO_DISPOSICION", capacidad_nodo=Decimal("120.00"))
        session.add_all([n1, n2, n3, n4, n5])
        session.flush()

        session.add_all([
            ModelArista(distancia_km=Decimal("18.50"), tiempo_estimado_min=35, id_nodo_origen=n1.id_nodo, id_nodo_destino=n3.id_nodo),
            ModelArista(distancia_km=Decimal("28.00"), tiempo_estimado_min=50, id_nodo_origen=n2.id_nodo, id_nodo_destino=n3.id_nodo),
            ModelArista(distancia_km=Decimal("22.00"), tiempo_estimado_min=40, id_nodo_origen=n3.id_nodo, id_nodo_destino=n4.id_nodo),
            ModelArista(distancia_km=Decimal("32.50"), tiempo_estimado_min=55, id_nodo_origen=n3.id_nodo, id_nodo_destino=n5.id_nodo),
            ModelArista(distancia_km=Decimal("26.00"), tiempo_estimado_min=45, id_nodo_origen=n1.id_nodo, id_nodo_destino=n4.id_nodo),
        ])
        session.commit()

