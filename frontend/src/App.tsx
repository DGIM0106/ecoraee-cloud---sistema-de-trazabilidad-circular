import React from "react";
import { BrowserRouter, Route, Routes, Navigate, Link } from "react-router-dom";
import { AuthProvider, useAuth, PANEL_ROUTES } from "./context/AuthContext";
import Navbar from "./components/organisms/NavBar";
import DashboardPage from "./pages/DashboardPage";
import CatalogosPage from "./pages/CatalogosPage";
import DispositivosPage from "./pages/DispositivosPage";
import SolicitudesLotesPage from "./pages/SolicitudesLotesPage";
import RedFlujoPage from "./pages/RedFlujoPage";
import UsuariosOrgPage from "./pages/UsuariosOrgPage";
import PortalGeneradorPage from "./pages/PortalGeneradorPage";
import VitrinaCircularPage from "./pages/VitrinaCircularPage";
import AuthPage from "./pages/AuthPage";

const LayoutContent: React.FC = () => {
  const { isAuthenticated, activePanel } = useAuth();

  // Bloqueo estricto: no permite ver ni interactuar con ninguna pantalla sin iniciar sesión
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen font-['Plus_Jakarta_Sans',sans-serif] text-[#1F2925] selection:bg-[#EBF2EE] selection:text-[#274C3D]">
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="*" element={<Navigate to="/auth" replace />} />
        </Routes>
      </div>
    );
  }

  const defaultRoute = PANEL_ROUTES[activePanel] || "/";

  return (
    <div className="flex min-h-screen bg-[#F8FAF9] font-['Plus_Jakarta_Sans',sans-serif] text-[#1F2925] selection:bg-[#EBF2EE] selection:text-[#274C3D]">
      <Navbar />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 pt-14 lg:pt-0">
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/catalogos" element={<CatalogosPage />} />
            <Route path="/dispositivos" element={<DispositivosPage />} />
            <Route path="/logistica" element={<SolicitudesLotesPage />} />
            <Route path="/red-flujo" element={<RedFlujoPage />} />
            <Route path="/usuarios" element={<UsuariosOrgPage />} />
            <Route path="/portal-generador" element={<PortalGeneradorPage />} />
            <Route path="/vitrina" element={<VitrinaCircularPage />} />
            <Route path="/auth" element={<Navigate to={defaultRoute} replace />} />
            <Route path="*" element={<Navigate to={defaultRoute} replace />} />
          </Routes>
        </main>

        <footer className="border-t border-slate-200/80 bg-white py-5 px-4 sm:px-6 mt-10">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span className="font-medium text-[#1F2925]">
              © 2026 EcoRAEE Cloud · Gestión Circular de Residuos Electrónicos
            </span>
            <div className="flex items-center gap-4">
              {activePanel === "admin" && (
                <Link to="/catalogos" className="text-[#274C3D] font-bold hover:underline">
                  Catálogos
                </Link>
              )}
              <Link to="/portal-generador" className="text-[#274C3D] font-bold hover:underline">
                Portal Generador
              </Link>
              <Link to="/vitrina" className="text-[#274C3D] font-bold hover:underline">
                Vitrina Circular
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <LayoutContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
