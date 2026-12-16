/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_AUTH_API_URL?: string;
  readonly VITE_CATALOGOS_API_URL?: string;
  readonly VITE_TRAZABILIDAD_API_URL?: string;
  readonly VITE_RED_API_URL?: string;
  readonly VITE_AUDITORIA_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
