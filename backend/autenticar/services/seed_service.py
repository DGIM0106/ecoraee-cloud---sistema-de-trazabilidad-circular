from sqlmodel import Session, select
from MyDBContext import engine
from models.model_users import ModelOrganizacion, ModelRol, ModelUsuario
from services.password_service import get_default_seed_password, hash_password


def seed_initial_data() -> None:
    default_pw_hash = hash_password(get_default_seed_password())
    with Session(engine) as session:
        if session.exec(select(ModelRol)).first() is not None:
            usuarios_sin_clave = session.exec(
                select(ModelUsuario).where(ModelUsuario.password_hash == None)  # noqa: E711
            ).all()
            if usuarios_sin_clave:
                for u in usuarios_sin_clave:
                    u.password_hash = default_pw_hash
                    session.add(u)
                session.commit()
            return

        rol_admin = ModelRol(
            nombre_rol="Administrador del Sistema",
            descripcion="Control total de usuarios, catálogos, auditoría y configuración",
        )
        rol_operador = ModelRol(
            nombre_rol="Operador de Centro de Acopio",
            descripcion="Recepción, registro de solicitudes, lotes e inventario inicial",
        )
        rol_tecnico = ModelRol(
            nombre_rol="Tecnico Clasificador",
            descripcion="Diagnóstico técnico y clasificación (Reutilización, Reciclaje, etc.)",
        )
        rol_logistico = ModelRol(
            nombre_rol="Coordinador Logístico de Flujo",
            descripcion="Planificación de transferencias, simulación de red y despacho",
        )
        rol_gestor = ModelRol(
            nombre_rol="Gestor de Reacondicionamiento",
            descripcion="Procesamiento circular, remediación y cierre final con evidencias",
        )
        session.add_all([rol_admin, rol_operador, rol_tecnico, rol_logistico, rol_gestor])

        org_emgirs = ModelOrganizacion(
            ruc="1790012345001",
            razon_social="Empresa Pública Metropolitana de Gestión Integral (EMGIRS-EP)",
            direccion="Av. Amazonas y República, Quito",
            telefono="02-3987000",
        )
        org_uide = ModelOrganizacion(
            ruc="1791234567001",
            razon_social="Universidad Internacional del Ecuador (UIDE) - Campus Verde",
            direccion="Av. Simón Bolívar y Av. Jorge Fernández, Quito",
            telefono="02-2985600",
        )
        org_ecotrans = ModelOrganizacion(
            ruc="1798765432001",
            razon_social="EcoTrans Logística Especializada S.A.",
            direccion="Panamericana Norte Km 14.5, Calderón",
            telefono="02-2821900",
        )
        session.add_all([org_emgirs, org_uide, org_ecotrans])
        session.flush()

        u_admin = ModelUsuario(
            nombre="Anthony Romo",
            correo="anthony.romo@ecoraee.ec",
            password_hash=default_pw_hash,
            id_organizacion=org_uide.id_organizacion,
            id_rol=rol_admin.id_rol,
        )
        u_tecnico = ModelUsuario(
            nombre="Ing. Carlos Mendoza",
            correo="carlos.mendoza@ecoraee.ec",
            password_hash=default_pw_hash,
            id_organizacion=org_emgirs.id_organizacion,
            id_rol=rol_tecnico.id_rol,
        )
        u_operador = ModelUsuario(
            nombre="Elena Valencia",
            correo="elena.valencia@ecoraee.ec",
            password_hash=default_pw_hash,
            id_organizacion=org_uide.id_organizacion,
            id_rol=rol_operador.id_rol,
        )
        u_logistico = ModelUsuario(
            nombre="Santiago Paredes",
            correo="santiago.paredes@ecoraee.ec",
            password_hash=default_pw_hash,
            id_organizacion=org_ecotrans.id_organizacion,
            id_rol=rol_logistico.id_rol,
        )
        session.add_all([u_admin, u_tecnico, u_operador, u_logistico])
        session.commit()

