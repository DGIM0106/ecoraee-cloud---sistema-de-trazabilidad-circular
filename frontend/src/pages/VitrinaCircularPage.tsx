import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Store,
  Search,
  CheckCircle2,
  Cpu,
  Tag,
  MapPin,
  Eye,
  X,
  ShieldAlert,
  Sparkles,
  ImageOff,
  HandHeart,
  RefreshCw,
} from "lucide-react";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { DispositivoDTO, ObjetoDTO } from "../types";
import Button from "../components/atoms/Button";

const CLASIFICACIONES_DISPONIBLES = new Set([
  "Reutilizacion",
  "Reacondicionamiento",
]);

const VitrinaCircularPage: React.FC = () => {
  const { user } = useAuth();

  const [dispositivos, setDispositivos] = useState<DispositivoDTO[]>([]);
  const [objetosMap, setObjetosMap] = useState<Record<string, ObjetoDTO>>({});
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [filtroModo, setFiltroModo] = useState<"disponibles" | "todos">("disponibles");
  const [search, setSearch] = useState("");
  const [detalleModal, setDetalleModal] = useState<DispositivoDTO | null>(null);
  const [solicitadosIds, setSolicitadosIds] = useState<Record<string, boolean>>({});
  const [solicitudToast, setSolicitudToast] = useState<string | null>(null);

  const cargarVitrina = useCallback(async () => {
    try {
      setLoading(true);
      setPageError(null);
      const [dispRes, objRes] = await Promise.all([
        apiClient.get<DispositivoDTO[]>("/dispositivos/"),
        apiClient.get<ObjetoDTO[]>("/catalogos/objetos"),
      ]);
      setDispositivos(dispRes.data || []);
      const map: Record<string, ObjetoDTO> = {};
      (objRes.data || []).forEach((o) => {
        map[o.id_objeto] = o;
      });
      setObjetosMap(map);
    } catch (err: any) {
      console.error("Error cargando vitrina circular:", err);
      setPageError(
        err.response?.data?.detail ||
          "No se pudo cargar el catálogo de equipos de la Vitrina Circular."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarVitrina();
  }, [cargarVitrina]);

  const getImagenDispositivo = (d: DispositivoDTO): string | null => {
    return d.imagen_url || objetosMap[d.id_objeto]?.imagen_url || null;
  };

  const esDisponible = (d: DispositivoDTO): boolean => {
    const clasif = d.evaluacion?.clasificacion_tecnica;
    return !!clasif && CLASIFICACIONES_DISPONIBLES.has(clasif);
  };

  const totalDisponibles = useMemo(
    () => dispositivos.filter(esDisponible).length,
    [dispositivos]
  );

  const dispositivosFiltrados = useMemo(() => {
    return dispositivos.filter((d) => {
      if (filtroModo === "disponibles" && !esDisponible(d)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          d.nombre_objeto.toLowerCase().includes(q) ||
          d.marca.toLowerCase().includes(q) ||
          d.modelo.toLowerCase().includes(q) ||
          d.nombre_categoria.toLowerCase().includes(q) ||
          d.num_serie.toLowerCase().includes(q) ||
          (d.evaluacion?.diagnostico || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [dispositivos, filtroModo, search]);

  const handleSolicitarAsignacion = (d: DispositivoDTO) => {
    setSolicitadosIds((prev) => ({ ...prev, [d.id_dispositivo]: true }));
    setSolicitudToast(
      `Solicitud de asignación enviada para ${d.nombre_objeto} (${d.num_serie}) a nombre de ${
        user?.razon_social || user?.nombre || "tu organización"
      }.`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#EBF2EE] text-[#274C3D] border border-[#C5D8CF] text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Store className="w-3 h-3" />
            Portal Beneficiario · Vitrina Circular
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2925]">
            Catálogo de Equipos para Reutilización y Reacondicionamiento
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Explora los dispositivos evaluados técnicamente, revisa su diagnóstico e imagen desde
            Amazon S3 y solicita asignación para tu organización beneficiaria.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={cargarVitrina}
          className="flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar Vitrina
        </Button>
      </div>

      {pageError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {solicitudToast && (
        <div className="p-4 rounded-2xl bg-[#EBF2EE] border border-[#C5D8CF] text-xs text-[#274C3D] font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{solicitudToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSolicitudToast(null)}
            className="text-[#274C3D] hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Barra de filtros */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltroModo("disponibles")}
            className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              filtroModo === "disponibles"
                ? "bg-[#274C3D] text-white shadow-xs"
                : "bg-[#F8FAF9] text-[#274C3D] border border-slate-200/80 hover:bg-[#EBF2EE]"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Disponibles (Reutilización / Reacondicionamiento) ({totalDisponibles})</span>
          </button>
          <button
            type="button"
            onClick={() => setFiltroModo("todos")}
            className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              filtroModo === "todos"
                ? "bg-[#274C3D] text-white shadow-xs"
                : "bg-[#F8FAF9] text-[#274C3D] border border-slate-200/80 hover:bg-[#EBF2EE]"
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>Todos ({dispositivos.length})</span>
          </button>
        </div>

        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar equipo, marca, modelo..."
            className="w-full pl-10 pr-4 py-2 bg-[#F8FAF9] border border-slate-200/80 text-slate-800 placeholder-slate-400 text-xs rounded-2xl outline-none focus:border-[#274C3D] focus:bg-white"
          />
        </div>
      </div>

      {/* Catálogo en tarjetas */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-12 text-center space-y-3">
          <div className="w-8 h-8 rounded-full border-3 border-[#274C3D] border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-semibold text-[#274C3D]">Cargando vitrina circular...</p>
        </div>
      ) : dispositivosFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-12 text-center space-y-3">
          <p className="text-sm font-bold text-[#1F2925]">
            No hay equipos disponibles con el filtro actual
          </p>
          <p className="text-xs text-slate-500">
            {filtroModo === "disponibles"
              ? "Prueba cambiar a 'Todos' o clasifica equipos como Reutilización / Reacondicionamiento desde Dispositivos."
              : "Aún no existen dispositivos registrados en el sistema."}
          </p>
          {filtroModo === "disponibles" && dispositivos.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setFiltroModo("todos")}>
              Ver todos los dispositivos ({dispositivos.length})
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {dispositivosFiltrados.map((disp) => {
            const imgUrl = getImagenDispositivo(disp);
            const disponible = esDisponible(disp);
            const yaSolicitado = !!solicitadosIds[disp.id_dispositivo];
            return (
              <div
                key={disp.id_dispositivo}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col hover:border-[#274C3D]/60 transition-all"
              >
                {/* Imagen embebida desde Amazon S3 */}
                <div className="relative h-48 bg-[#EBF2EE] flex items-center justify-center overflow-hidden border-b border-slate-200/70">
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={disp.nombre_objeto}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-[#527063]">
                      <ImageOff className="w-8 h-8 opacity-60" />
                      <span className="text-[11px] font-semibold">Sin imagen S3 en catálogo</span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold shadow-xs ${
                        disponible
                          ? "bg-[#1E3B2F] text-emerald-300"
                          : "bg-white/90 text-slate-700 border border-slate-200"
                      }`}
                    >
                      {disp.evaluacion?.clasificacion_tecnica || "Pendiente de evaluación"}
                    </span>
                  </div>

                  <span className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-lg bg-white/95 text-[#274C3D] text-[10px] font-bold border border-[#C5D8CF]">
                    {disp.estado_actual}
                  </span>
                </div>

                {/* Cuerpo de la tarjeta */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#274C3D] bg-[#EBF2EE] px-2 py-0.5 rounded-lg border border-[#C5D8CF]">
                        <Tag className="w-3 h-3" />
                        {disp.nombre_categoria}
                      </span>
                      <h3 className="text-sm font-bold text-[#1F2925] mt-1.5 leading-snug">
                        {disp.nombre_objeto}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        {disp.marca} · {disp.modelo}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-[#EBF2EE]">
                      <span className="font-mono font-bold text-[#274C3D]">{disp.num_serie}</span>
                      <span className="flex items-center gap-1 truncate max-w-[160px]">
                        <MapPin className="w-3 h-3 shrink-0 text-[#274C3D]" />
                        {disp.nombre_centro}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#F8FAF9] border border-slate-200/70 text-[11px] text-slate-600">
                      <span className="font-bold text-[#1F2925] block mb-0.5">
                        Diagnóstico técnico:
                      </span>
                      <p className="line-clamp-2">
                        {disp.evaluacion?.diagnostico ||
                          "Equipo en espera de evaluación técnica en centro."}
                      </p>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex items-center gap-2 pt-2 border-t border-[#EBF2EE]">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDetalleModal(disp)}
                      className="flex-1 flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detalles</span>
                    </Button>

                    <Button
                      variant={yaSolicitado ? "secondary" : "primary"}
                      size="sm"
                      disabled={!disponible || yaSolicitado}
                      onClick={() => handleSolicitarAsignacion(disp)}
                      className="flex-1 flex items-center justify-center gap-1.5"
                    >
                      <HandHeart className="w-3.5 h-3.5" />
                      <span>{yaSolicitado ? "Solicitado" : "Solicitar"}</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Detalles del Equipo */}
      {detalleModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden border border-slate-200/80 shadow-2xl">
            <div className="relative h-56 bg-[#EBF2EE] flex items-center justify-center">
              {getImagenDispositivo(detalleModal) ? (
                <img
                  src={getImagenDispositivo(detalleModal) as string}
                  alt={detalleModal.nombre_objeto}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#527063]">
                  <ImageOff className="w-10 h-10 opacity-60" />
                  <span className="text-xs font-semibold">Sin imagen cargada en S3</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setDetalleModal(null)}
                className="absolute top-3 right-3 p-2 rounded-xl bg-white/90 text-slate-700 hover:bg-white cursor-pointer shadow-xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#EBF2EE] text-[#274C3D] font-bold text-[10px] border border-[#C5D8CF]">
                  {detalleModal.nombre_categoria}
                </span>
                <h3 className="text-lg font-bold text-[#1F2925] mt-1">
                  {detalleModal.nombre_objeto}
                </h3>
                <p className="text-slate-500">
                  {detalleModal.marca} · {detalleModal.modelo} · Serie{" "}
                  <strong className="font-mono text-[#274C3D]">{detalleModal.num_serie}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F8FAF9] border border-slate-200/70">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Estado Actual
                  </span>
                  <span className="font-bold text-[#274C3D]">{detalleModal.estado_actual}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAF9] border border-slate-200/70">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Ubicación
                  </span>
                  <span className="font-bold text-[#1F2925]">{detalleModal.nombre_centro}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#EBF2EE]/70 border border-[#C5D8CF] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#274C3D] block">
                  Evaluación y Clasificación Técnica
                </span>
                <p className="font-bold text-[#1F2925]">
                  {detalleModal.evaluacion?.clasificacion_tecnica || "Sin evaluación aún"}
                </p>
                <p className="text-slate-600">
                  {detalleModal.evaluacion?.diagnostico ||
                    "Este equipo aún no registra diagnóstico técnico."}
                </p>
                {detalleModal.evaluacion?.descripcion_condicion && (
                  <p className="text-[11px] text-[#274C3D] font-semibold pt-1">
                    Condición física: {detalleModal.evaluacion.descripcion_condicion}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#EBF2EE]">
                <Button variant="secondary" size="sm" onClick={() => setDetalleModal(null)}>
                  Cerrar
                </Button>
                {esDisponible(detalleModal) && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!!solicitadosIds[detalleModal.id_dispositivo]}
                    onClick={() => {
                      handleSolicitarAsignacion(detalleModal);
                      setDetalleModal(null);
                    }}
                  >
                    {solicitadosIds[detalleModal.id_dispositivo]
                      ? "Asignación Solicitada"
                      : "Solicitar Asignación"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VitrinaCircularPage;
