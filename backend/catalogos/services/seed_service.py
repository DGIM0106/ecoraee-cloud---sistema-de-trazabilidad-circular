from datetime import datetime, timezone
from decimal import Decimal
from sqlmodel import Session, select
from MyDBContext import engine
from models.model_catalogs import (
    ModelTipoCentro,
    ModelCentro,
    ModelCategoria,
    ModelObjeto,
    ModelCondicion,
    ModelEstadoCatalogo,
    ModelInventario,
)


def seed_initial_data() -> None:
    with Session(engine) as session:
        if session.exec(select(ModelTipoCentro)).first() is not None:
            return

        tc_acopio = ModelTipoCentro(nombre_tipo="Centro de Acopio Primario")
        tc_clasif = ModelTipoCentro(nombre_tipo="Planta de Clasificación")
        tc_taller = ModelTipoCentro(nombre_tipo="Taller Reacondicionamiento")
        tc_reciclaje = ModelTipoCentro(nombre_tipo="Planta de Reciclaje y Disposición")
        session.add_all([tc_acopio, tc_clasif, tc_taller, tc_reciclaje])

        cond_1 = ModelCondicion(descripcion_condicion="Excelente / Reutilización Directa")
        cond_2 = ModelCondicion(descripcion_condicion="Reparable con Reemplazo de Componentes Menores")
        cond_3 = ModelCondicion(descripcion_condicion="Inoperativo con Componentes Críticos Recuperables")
        cond_4 = ModelCondicion(descripcion_condicion="Dañado Severo / Desensamble y Reciclaje")
        cond_5 = ModelCondicion(descripcion_condicion="Residuo Peligroso / Disposición Final Controlada")
        session.add_all([cond_1, cond_2, cond_3, cond_4, cond_5])

        est_1 = ModelEstadoCatalogo(orden=1, nombre_estado="Recibido en Centro")
        est_2 = ModelEstadoCatalogo(orden=2, nombre_estado="En Evaluación")
        est_3 = ModelEstadoCatalogo(orden=3, nombre_estado="Evaluado / Clasificado")
        est_4 = ModelEstadoCatalogo(orden=4, nombre_estado="En Tránsito")
        est_5 = ModelEstadoCatalogo(orden=5, nombre_estado="Recibido en Destino")
        est_6 = ModelEstadoCatalogo(orden=6, nombre_estado="Cerrado / Trazabilidad Completa")
        session.add_all([est_1, est_2, est_3, est_4, est_5, est_6])
        session.flush()

        c_norte = ModelCentro(
            codigo_centro="C-NOR-01",
            nombre_centro="Centro Acopio Norte (UIDE)",
            direccion="Av. Simón Bolívar y Av. Manuel Córdova Galarza",
            ciudad="Quito Norte",
            capacidad_max_ton=Decimal("45.00"),
            id_tipo_centro=tc_acopio.id_tipo_centro,
        )
        c_sur = ModelCentro(
            codigo_centro="C-SUR-02",
            nombre_centro="Centro Acopio Sur (Quitumbe)",
            direccion="Av. Cóndor Ñan y Quitumbe Ñan",
            ciudad="Quito Sur",
            capacidad_max_ton=Decimal("50.00"),
            id_tipo_centro=tc_acopio.id_tipo_centro,
        )
        c_clasif = ModelCentro(
            codigo_centro="C-CLA-03",
            nombre_centro="Planta de Clasificación Calderón",
            direccion="Panamericana Norte Km 15, Calderón",
            ciudad="Calderón",
            capacidad_max_ton=Decimal("75.00"),
            id_tipo_centro=tc_clasif.id_tipo_centro,
        )
        c_taller = ModelCentro(
            codigo_centro="T-REA-04",
            nombre_centro="Taller de Reacondicionamiento UIDE",
            direccion="Bloque Laboratorios C-2, UIDE",
            ciudad="Quito",
            capacidad_max_ton=Decimal("30.00"),
            id_tipo_centro=tc_taller.id_tipo_centro,
        )
        c_reciclaje = ModelCentro(
            codigo_centro="P-REC-05",
            nombre_centro="Planta de Reciclaje y Disposición Pifo",
            direccion="Parque Industrial Pifo, Lote 14",
            ciudad="Pifo",
            capacidad_max_ton=Decimal("120.00"),
            id_tipo_centro=tc_reciclaje.id_tipo_centro,
        )
        session.add_all([c_norte, c_sur, c_clasif, c_taller, c_reciclaje])

        cat_tic = ModelCategoria(
            codigo_categoria="CAT-TIC",
            nombre_categoria="Informática y Telecomunicaciones (TIC)",
            descripcion="Laptops, computadoras de escritorio, servidores, routers y teléfonos",
        )
        cat_consumo = ModelCategoria(
            codigo_categoria="CAT-CON",
            nombre_categoria="Aparatos Electrónicos de Consumo",
            descripcion="Monitores, televisores, proyectores y equipos de audio/video",
        )
        cat_blanca = ModelCategoria(
            codigo_categoria="CAT-LB",
            nombre_categoria="Electrodomésticos y Línea Blanca",
            descripcion="Microondas, refrigeradoras, lavadoras y pequeños electrodomésticos",
        )
        cat_impresion = ModelCategoria(
            codigo_categoria="CAT-IMP",
            nombre_categoria="Equipos de Impresión y Oficina",
            descripcion="Impresoras láser, multifuncionales, escáneres y UPS",
        )
        session.add_all([cat_tic, cat_consumo, cat_blanca, cat_impresion])
        session.flush()

        obj_laptop_dell = ModelObjeto(
            codigo_objeto="OBJ-LAP-DELL7490",
            nombre_objeto="Laptop Empresarial Dell Latitude 7490",
            marca="Dell",
            modelo="Latitude 7490",
            descripcion="Portátil corporativa 14 pulgadas",
            peso_estimado_kg=Decimal("1.45"),
            id_categoria=cat_tic.id_categoria,
        )
        obj_laptop_lenovo = ModelObjeto(
            codigo_objeto="OBJ-LAP-LENT480",
            nombre_objeto="Laptop Lenovo ThinkPad T480",
            marca="Lenovo",
            modelo="ThinkPad T480",
            descripcion="Portátil profesional serie ThinkPad",
            peso_estimado_kg=Decimal("1.65"),
            id_categoria=cat_tic.id_categoria,
        )
        obj_switch_cisco = ModelObjeto(
            codigo_objeto="OBJ-NET-CISCO2960",
            nombre_objeto="Switch de Red Cisco Catalyst 2960-X",
            marca="Cisco",
            modelo="Catalyst 2960-X",
            descripcion="Switch administrable 24 puertos Gigabit",
            peso_estimado_kg=Decimal("3.80"),
            id_categoria=cat_tic.id_categoria,
        )
        obj_monitor_dell = ModelObjeto(
            codigo_objeto="OBJ-MON-DELLU2419",
            nombre_objeto="Monitor IPS Dell UltraSharp 24",
            marca="Dell",
            modelo="UltraSharp U2419H",
            descripcion="Monitor LED IPS Full HD 24 pulgadas",
            peso_estimado_kg=Decimal("4.80"),
            id_categoria=cat_consumo.id_categoria,
        )
        obj_impresora_hp = ModelObjeto(
            codigo_objeto="OBJ-IMP-HPM404",
            nombre_objeto="Impresora Láser HP LaserJet Pro M404n",
            marca="HP",
            modelo="LaserJet Pro M404n",
            descripcion="Impresora láser monocromática de oficina",
            peso_estimado_kg=Decimal("8.22"),
            id_categoria=cat_impresion.id_categoria,
        )
        session.add_all([
            obj_laptop_dell,
            obj_laptop_lenovo,
            obj_switch_cisco,
            obj_monitor_dell,
            obj_impresora_hp,
        ])

        session.add(
            ModelInventario(
                stock_actual=1,
                fecha_actualizacion=datetime.now(timezone.utc),
                id_centro=c_norte.id_centro,
                id_categoria=cat_tic.id_categoria,
            )
        )
        session.commit()

