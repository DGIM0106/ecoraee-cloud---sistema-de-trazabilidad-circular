import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Recycle,
  LayoutDashboard,
  Cpu,
  FolderTree,
  Truck,
  Network,
  Users,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  Send,
  Store,
} from "lucide-react";
import Avatar from "../atoms/Avatar";
import { useAuth, PANEL_ROUTES, type PanelMode } from "../../context/AuthContext";

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_PANEL: Record<PanelMode, NavItem[]> = {
  admin: [
    { path: "/", label: "Inicio", icon: LayoutDashboard },
    { path: "/catalogos", label: "Catálogos", icon: FolderTree },
    { path: "/dispositivos", label: "Dispositivos", icon: Cpu },
    { path: "/logistica", label: "Logística", icon: Truck },
    { path: "/red-flujo", label: "Red Logística", icon: Network },
    { path: "/usuarios", label: "Usuarios", icon: Users },
  ],
  generador: [
    { path: "/portal-generador", label: "Mis Solicitudes RAEE", icon: Send },
  ],
  beneficiario: [
    { path: "/vitrina", label: "Vitrina Circular", icon: Store },
  ],
};

const PANEL_SWITCHER: Array<{
  id: PanelMode;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "admin", label: "Panel Admin", shortLabel: "Admin", icon: LayoutDashboard },
  { id: "generador", label: "Portal Generador", shortLabel: "Generador", icon: Send },
  { id: "beneficiario", label: "Portal Beneficiario", shortLabel: "Beneficiario", icon: Store },
];

const Navbar: React.FC = () => {
  const { user, activePanel, setActivePanel, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = NAV_BY_PANEL[activePanel] || NAV_BY_PANEL.admin;

  const handlePanelChange = (panel: PanelMode) => {
    setActivePanel(panel);
    navigate(PANEL_ROUTES[panel]);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate("/auth", { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1E3B2F] text-white select-none">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <Link
          to={PANEL_ROUTES[activePanel]}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 group"
        >
          <div className="w-10 h-10 rounded-2xl bg-[#274C3D] border border-emerald-400/25 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Recycle className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <span className="text-base font-black tracking-tight text-white block leading-tight">
              EcoRAEE <span className="text-emerald-300">Cloud</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/70">
              Gestión Circular RAEE
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-xl text-emerald-100/80 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navegación del panel activo */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200/60">
          {activePanel === "admin"
            ? "Operación & Administración"
            : activePanel === "generador"
              ? "Portal Generador"
              : "Portal Beneficiario"}
        </p>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                isActive
                  ? "bg-emerald-500/20 text-white border border-emerald-400/30 shadow-xs"
                  : "text-emerald-100/80 hover:bg-white/10 hover:text-white border border-transparent"
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? "text-emerald-300" : "text-emerald-200/70"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Parte inferior: Selector rápido de panel + Usuario + Cerrar Sesión */}
      <div className="p-3 border-t border-white/10 space-y-3 bg-[#183127]">
        {/* Selector rápido de 3 paneles */}
        <div className="space-y-1.5">
          <p className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200/60">
            Cambiar Panel
          </p>
          <div className="space-y-1">
            {PANEL_SWITCHER.map((panel) => {
              const Icon = panel.icon;
              const isSelected = activePanel === panel.id;
              return (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => handlePanelChange(panel.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#274C3D] text-emerald-300 border border-emerald-400/30"
                      : "text-emerald-100/75 hover:bg-white/10 hover:text-white border border-transparent"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{panel.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Usuario activo + Logout */}
        {user && (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl bg-white/5 border border-white/10">
              <Avatar name={user.nombre} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white leading-tight truncate">
                  {user.nombre}
                </p>
                <p className="text-[10px] font-semibold text-emerald-300 flex items-center gap-1 truncate">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span className="truncate">{user.nombre_rol}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Barra superior móvil con botón hamburguesa */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-40 h-14 bg-[#1E3B2F] text-white border-b border-white/10 px-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl bg-[#274C3D] text-emerald-300 hover:bg-emerald-800 cursor-pointer"
            aria-label="Abrir menú"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Recycle className="w-5 h-5 text-emerald-300" />
            <span className="text-sm font-black tracking-tight">
              EcoRAEE <span className="text-emerald-300">Cloud</span>
            </span>
          </div>
        </div>
        {user && (
          <span className="text-[11px] font-semibold text-emerald-200 truncate max-w-[140px]">
            {user.nombre}
          </span>
        )}
      </div>

      {/* Overlay móvil */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-64 h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Sidebar fija en escritorio */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 shadow-xl border-r border-emerald-950/30">
        {sidebarContent}
      </aside>
    </>
  );
};

export default Navbar;
