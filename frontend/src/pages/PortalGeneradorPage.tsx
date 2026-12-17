import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Send,
  ClipboardList,
  Building2,
  CheckCircle2,
  Clock,
  Truck,
  Search,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { CentroDTO, SolicitudDTO, UUID } from "../types";
import Button from "../components/atoms/Button";
import Input from "../components/atoms/Input";
import FormField from "../components/molecules/FormField";

const ESTADO_STYLES: Record<string, string> = {
  Pendiente: "bg-amber-50 text-amber-800 border-amber-200",
  Asignada: "bg-sky-50 text-sky-800 border-sky-200",
  "En Recoleccion": "bg-emerald-50 text-emerald-800 border-emerald-200",
  Finalizada: "bg-[#EBF2EE] text-[#274C3D] border-[#C5D8CF]",
};

const PortalGeneradorPage: React.FC = () => {
  const { user } = useAuth();

  const [solicitudes, setSolicitudes] = useState<SolicitudDTO[]>([]);
  const [centros, setCentros] = useState<CentroDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [codigoSol, setCodigoSol] = useState("");
  const [idCentro, setIdCentro] = useState<UUID>("");
  const [estadoInicial, setEstadoInicial] = useState("Pendiente");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");

  const sugerirCodigo = (lista: SolicitudDTO[]) => {
    const nextNum = String(lista.length + 1).padStart(3, "0");
    return `SOL-2026-${nextNum}`;
  };

  const cargarDatos = useCallback(async () => {
    try {
      setLoading(true);
      setPageError(null);
      const [solRes, cenRes] = await Promise.all([
        apiClient.get<SolicitudDTO[]>("/solicitudes/"),
        apiClient.get<CentroDTO[]>("/catalogos/centros"),
      ]);
      const sols = solRes.data || [];
      const cens = cenRes.data || [];
      setSolicitudes(sols);
      setCentros(cens);
      setCodigoSol((prev) => prev || sugerirCodigo(sols));
      if (cens.length > 0) {
        setIdCentro((prev) => prev || cens[0].id_centro);
      }
    } catch (err: any) {
      console.error("Error cargando portal generador:", err);
      setPageError(
        err.response?.data?.detail ||
          "No se pudieron cargar las solicitudes ni los centros de acopio."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const handleCrearSolicitud = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    if (!codigoSol.trim() || !idCentro) {
      setFormError("Ingresa un código de solicitud y selecciona un centro de acopio.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiClient.post<SolicitudDTO>("/solicitudes/", {
        codigo_solicitud: codigoSol.trim().toUpperCase(),
        estado_recoleccion: estadoInicial,
        id_centro: idCentro,
        id_usuario: user?.id_usuario,
      });
      setSuccessMsg(
        `Solicitud ${res.data.codigo_solicitud} registrada correctamente en ${res.data.nombre_centro}.`
      );
      const updated = [res.data, ...solicitudes];
      setSolicitudes(updated);
      setCodigoSol(sugerirCodigo(updated));
    } catch (err: any) {
      setFormError(
        err.response?.data?.detail || "No se pudo registrar la solicitud de recolección."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const solicitudesFiltradas = useMemo(() => {
    return solicitudes.filter((s) => {
      if (estadoFiltro && s.estado_recoleccion !== estadoFiltro) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.codigo_solicitud.toLowerCase().includes(q) ||
          s.nombre_centro.toLowerCase().includes(q) ||
          s.codigo_centro.toLowerCase().includes(q) ||
          s.estado_recoleccion.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [solicitudes, estadoFiltro, search]);

  const kpis = useMemo(() => {
    return {
      total: solicitudes.length,
      pendientes: solicitudes.filter((s) => s.estado_recoleccion === "Pendiente").length,
      enCurso: solicitudes.filter(
        (s) => s.estado_recoleccion === "Asignada" || s.estado_recoleccion === "En Recoleccion"
      ).length,
      finalizadas: solicitudes.filter((s) => s.estado_recoleccion === "Finalizada").length,
    };
  }, [solicitudes]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#EBF2EE] text-[#274C3D] border border-[#C5D8CF] text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Send className="w-3 h-3" />
            Portal Generador RAEE
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2925]">
            Registro y Seguimiento de Entregas RAEE
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Solicita la recolección o entrega de equipos electrónicos en centros de acopio
            autorizados y consulta el estado de cada trámite en tiempo real.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={cargarDatos}
          className="flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar
        </Button>
      </div>

      {pageError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* KPIs rápidos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Total Solicitudes
          </p>
          <p className="text-2xl font-black text-[#1F2925] mt-1">{kpis.total}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Pendientes
          </p>
          <p className="text-2xl font-black text-amber-700 mt-1">{kpis.pendientes}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
            <Truck className="w-3.5 h-3.5" /> En Proceso
          </p>
          <p className="text-2xl font-black text-[#274C3D] mt-1">{kpis.enCurso}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <p className="text-[11px] font-bold text-[#274C3D] uppercase tracking-wider flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Finalizadas
          </p>
          <p className="text-2xl font-black text-[#274C3D] mt-1">{kpis.finalizadas}</p>
        </div>
      </div>

      {/* Formulario nueva solicitud */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-[#EBF2EE] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1F2925] flex items-center gap-2">
              <Send className="w-4 h-4 text-[#274C3D]" />
              <span>Registrar Nueva Solicitud de Recolección</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generador activo: <strong className="text-[#274C3D]">{user?.nombre}</strong> (
              {user?.razon_social})
            </p>
          </div>
        </div>

        {formError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {formError}
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-[#EBF2EE] border border-[#C5D8CF] text-xs text-[#274C3D] font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleCrearSolicitud} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end text-xs">
          <FormField label="Código de Solicitud">
            <Input
              value={codigoSol}
              onChange={(e) => setCodigoSol(e.target.value)}
              placeholder="SOL-2026-002"
              required
            />
          </FormField>

          <FormField label="Centro de Acopio Destino">
            <select
              value={idCentro}
              onChange={(e) => setIdCentro(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200/80 text-slate-800 text-xs rounded-xl focus:border-[#274C3D] outline-none"
            >
              <option value="">Selecciona un centro...</option>
              {centros.map((c) => (
                <option key={c.id_centro} value={c.id_centro}>
                  {c.nombre_centro} ({c.codigo_centro})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Estado Inicial">
            <select
              value={estadoInicial}
              onChange={(e) => setEstadoInicial(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200/80 text-slate-800 text-xs rounded-xl focus:border-[#274C3D] outline-none"
            >
              <option value="Pendiente">Pendiente</option>
              <option value="Asignada">Asignada</option>
              <option value="En Recoleccion">En Recolección</option>
            </select>
          </FormField>

          <div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitting}
              disabled={centros.length === 0}
              className="w-full flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Solicitud</span>
            </Button>
          </div>
        </form>
      </div>

      {/* Tabla de solicitudes */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#EBF2EE] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#1F2925] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#274C3D]" />
            <span>Historial de Solicitudes de Recolección ({solicitudesFiltradas.length})</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código o centro..."
                className="pl-9 pr-3 py-2 bg-[#F8FAF9] border border-slate-200/80 text-xs rounded-xl outline-none focus:border-[#274C3D] focus:bg-white"
              />
            </div>

            <select
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value)}
              className="px-3 py-2 bg-[#F8FAF9] border border-slate-200/80 text-xs rounded-xl outline-none focus:border-[#274C3D]"
            >
              <option value="">Todos los estados</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Asignada">Asignada</option>
              <option value="En Recoleccion">En Recolección</option>
              <option value="Finalizada">Finalizada</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 rounded-full border-3 border-[#274C3D] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs font-semibold text-[#274C3D]">Cargando solicitudes...</p>
          </div>
        ) : solicitudesFiltradas.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No se encontraron solicitudes con los filtros seleccionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F2F7F4] text-[#274C3D] uppercase text-[10px] tracking-wider font-bold">
                <tr>
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">Centro de Acopio</th>
                  <th className="py-3 px-4">Fecha Registro</th>
                  <th className="py-3 px-4 text-center">Lotes</th>
                  <th className="py-3 px-4 text-center">Equipos RAEE</th>
                  <th className="py-3 px-4 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2EE]">
                {solicitudesFiltradas.map((sol) => (
                  <tr key={sol.id_solicitud} className="hover:bg-[#F9FCFA]">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#274C3D]">
                      {sol.codigo_solicitud}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2 font-semibold text-[#1F2925]">
                        <Building2 className="w-3.5 h-3.5 text-[#274C3D] shrink-0" />
                        <span>{sol.nombre_centro}</span>
                      </div>
                      {sol.codigo_centro && (
                        <span className="text-[10px] font-mono text-slate-400">
                          {sol.codigo_centro}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {new Date(sol.fecha_solicitud).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                      {sol.total_lotes}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-[#274C3D]">
                      {sol.total_dispositivos}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-xl border text-[10px] font-bold ${
                          ESTADO_STYLES[sol.estado_recoleccion] ||
                          "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {sol.estado_recoleccion}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PortalGeneradorPage;
