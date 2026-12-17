import React, { createContext, useContext, useState, useEffect } from "react";
import apiClient from "../api/client";
import type { UserDTO, UUID } from "../types";

export type PanelMode = "admin" | "generador" | "beneficiario";

export const PANEL_ROUTES: Record<PanelMode, string> = {
  admin: "/",
  generador: "/portal-generador",
  beneficiario: "/vitrina",
};

export const inferPanelFromRole = (nombreRol?: string): PanelMode => {
  const norm = (nombreRol || "").toLowerCase();
  if (norm.includes("generador")) return "generador";
  if (norm.includes("beneficiario") || norm.includes("vitrina")) return "beneficiario";
  return "admin";
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_PANELS: PanelMode[] = ["admin", "generador", "beneficiario"];

interface AuthContextType {
  user: UserDTO | null;
  usersList: UserDTO[];
  activePanel: PanelMode;
  setActivePanel: (panel: PanelMode) => void;
  login: (userData: UserDTO, preferredPanel?: PanelMode) => void;
  logout: () => void;
  switchUser: (id_usuario: UUID) => void;
  refreshUsers: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserDTO | null>(() => {
    try {
      const saved = localStorage.getItem("ecoraee_user");
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.id_usuario === "string" && UUID_REGEX.test(parsed.id_usuario)) {
        return parsed as UserDTO;
      }
      localStorage.removeItem("ecoraee_user");
      return null;
    } catch {
      return null;
    }
  });

  const [activePanel, setActivePanelState] = useState<PanelMode>(() => {
    try {
      const savedPanel = localStorage.getItem("ecoraee_panel") as PanelMode | null;
      if (savedPanel && VALID_PANELS.includes(savedPanel)) {
        return savedPanel;
      }
      return "admin";
    } catch {
      return "admin";
    }
  });

  const [usersList, setUsersList] = useState<UserDTO[]>([]);

  const refreshUsers = async () => {
    try {
      const res = await apiClient.get<UserDTO[]>("/auth/users");
      setUsersList(res.data || []);
      setUser((current) => {
        if (!current) return null;
        const fresh = (res.data || []).find((u) => u.id_usuario === current.id_usuario);
        return fresh || current;
      });
    } catch (err) {
      console.error("No se pudieron cargar los usuarios desde la base de datos:", err);
    }
  };

  useEffect(() => {
    refreshUsers();
  }, []);

  useEffect(() => {
    if (user) {
      localStorage.setItem("ecoraee_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("ecoraee_user");
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem("ecoraee_panel", activePanel);
  }, [activePanel]);

  const setActivePanel = (panel: PanelMode) => {
    setActivePanelState(panel);
  };

  const login = (userData: UserDTO, preferredPanel?: PanelMode) => {
    setUser(userData);
    const targetPanel = preferredPanel || inferPanelFromRole(userData.nombre_rol);
    setActivePanelState(targetPanel);
  };

  const logout = () => {
    setUser(null);
    setActivePanelState("admin");
    localStorage.removeItem("ecoraee_user");
    localStorage.removeItem("ecoraee_panel");
  };

  const switchUser = (id_usuario: UUID) => {
    const found = usersList.find((u) => u.id_usuario === id_usuario);
    if (found) {
      setUser(found);
      setActivePanelState(inferPanelFromRole(found.nombre_rol));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        usersList,
        activePanel,
        setActivePanel,
        login,
        logout,
        switchUser,
        refreshUsers,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de un AuthProvider");
  }
  return context;
};
