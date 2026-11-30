/// <reference types="vite/client" />

// The dashboard reads no VITE_ variable: the session lives in the cookies of
// the Next client's /api/session route.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- nothing is read
interface ImportMetaEnv {}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
