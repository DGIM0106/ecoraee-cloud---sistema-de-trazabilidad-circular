import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Recycle, Lock, Eye, EyeOff, LogIn } from "lucide-react";
import apiClient from "../api/client";
import {
  useAuth,
  PANEL_ROUTES,
  inferPanelFromRole,
} from "../context/AuthContext";
import type { UserDTO } from "../types";
import Button from "../components/atoms/Button";
import Input from "../components/atoms/Input";
import FormField from "../components/molecules/FormField";

const AuthPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!correo.trim() || !password) {
      setError("Ingresa tu correo electrónico y contraseña.");
      return;
    }

    try {
      setLoading(true);
      const res = await apiClient.post<{ message: string; user: UserDTO }>("/auth/login", {
        correo: correo.trim(),
        password,
      });
      const loggedUser = res.data.user;
      const targetPanel = inferPanelFromRole(loggedUser.nombre_rol);
      login(loggedUser, targetPanel);
      navigate(PANEL_ROUTES[targetPanel], { replace: true });
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          "Correo o contraseña incorrectos."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1E3B2F] via-[#274C3D] to-[#173026] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="w-16 h-16 rounded-2xl bg-white/10 border border-emerald-300/30 backdrop-blur-sm flex items-center justify-center text-white shadow-lg mx-auto">
          <Recycle className="w-9 h-9 text-emerald-300" />
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200 bg-white/10 px-3 py-1 rounded-full border border-emerald-300/20 mb-2">
            <Lock className="w-3 h-3" />
            Acceso Autenticado
          </span>
          <h1 className="text-3xl font-black text-white tracking-tight">
            EcoRAEE <span className="text-emerald-300">Cloud</span>
          </h1>
          <p className="text-xs text-emerald-100/80 font-medium mt-1">
            Inicia sesión para acceder a la plataforma de trazabilidad circular RAEE
          </p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-2xl space-y-6">
          <div className="flex items-center gap-2.5 border-b border-[#EBF2EE] pb-4">
            <div className="w-9 h-9 rounded-xl bg-[#EBF2EE] text-[#274C3D] flex items-center justify-center">
              <LogIn className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1F2925] leading-tight">
                Iniciar Sesión
              </h2>
              <p className="text-[11px] text-slate-500">
                Ingresa tus credenciales registradas
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
            <FormField label="Correo Electrónico">
              <Input
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="usuario@ecoraee.ec"
                autoComplete="email"
                required
              />
            </FormField>

            <FormField label="Contraseña">
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#274C3D] cursor-pointer"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </FormField>

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={loading}
              className="w-full mt-2"
            >
              Ingresar a EcoRAEE Cloud
            </Button>
          </form>

          <p className="text-[11px] text-center text-slate-400 pt-2 border-t border-[#EBF2EE]">
            El registro de nuevos usuarios es gestionado desde el Panel Administrativo.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
