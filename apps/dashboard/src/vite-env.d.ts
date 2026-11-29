/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Session cookie lifetime in days for the fallback cookie helper. */
  readonly VITE_JWT_EXPIRES_IN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
