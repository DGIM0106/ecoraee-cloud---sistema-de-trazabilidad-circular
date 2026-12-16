import axios from "axios";

const cleanUrl = (value?: string): string =>
  (value || "").trim().replace(/\/+$/, "");

const UNIFIED_API_URL = cleanUrl(import.meta.env.VITE_API_URL);

const SERVICE_URLS = {
  auth:
    cleanUrl(import.meta.env.VITE_AUTH_API_URL) ||
    UNIFIED_API_URL ||
    "http://localhost:8001",
  catalogos:
    cleanUrl(import.meta.env.VITE_CATALOGOS_API_URL) ||
    UNIFIED_API_URL ||
    "http://localhost:8002",
  trazabilidad:
    cleanUrl(import.meta.env.VITE_TRAZABILIDAD_API_URL) ||
    UNIFIED_API_URL ||
    "http://localhost:8003",
  red:
    cleanUrl(import.meta.env.VITE_RED_API_URL) ||
    UNIFIED_API_URL ||
    "http://localhost:8004",
  auditoria:
    cleanUrl(import.meta.env.VITE_AUDITORIA_API_URL) ||
    UNIFIED_API_URL ||
    "http://localhost:8005",
} as const;

const API_URL = UNIFIED_API_URL || SERVICE_URLS.auth;

const PREFIX_ROUTING: Array<{ prefix: string; baseUrl: string }> = [
  { prefix: "/auth", baseUrl: SERVICE_URLS.auth },
  { prefix: "/catalogos", baseUrl: SERVICE_URLS.catalogos },
  { prefix: "/solicitudes", baseUrl: SERVICE_URLS.trazabilidad },
  { prefix: "/dispositivos", baseUrl: SERVICE_URLS.trazabilidad },
  { prefix: "/red", baseUrl: SERVICE_URLS.red },
  { prefix: "/auditoria", baseUrl: SERVICE_URLS.auditoria },
];

const resolveServiceBaseUrl = (requestUrl?: string): string => {
  if (!requestUrl || /^https?:\/\//i.test(requestUrl)) {
    return API_URL;
  }
  const normalized = requestUrl.startsWith("/") ? requestUrl : `/${requestUrl}`;
  for (const route of PREFIX_ROUTING) {
    if (
      normalized === route.prefix ||
      normalized.startsWith(`${route.prefix}/`) ||
      normalized.startsWith(`${route.prefix}?`)
    ) {
      return route.baseUrl;
    }
  }
  return API_URL;
};

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.request.use((config) => {
  if (!config.url || !/^https?:\/\//i.test(config.url)) {
    config.baseURL = resolveServiceBaseUrl(config.url);
  }
  return config;
});

export { API_URL, SERVICE_URLS, resolveServiceBaseUrl };
export default axiosInstance;
export { axiosInstance as apiClient };
