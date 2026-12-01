/**
 * Everything the stack under test is configured with. All values here are
 * test-only and fake: they protect nothing and are safe to commit.
 *
 * Nothing in this workspace reads a `.env` file. The launcher passes every
 * variable the apps need (see `appEnvironment` in stack.ts), and process
 * environment wins over the apps' own `.env` files in Node
 * (`--env-file-if-exists`), Next and Vite alike.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

export const E2E_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
export const REPO_ROOT = path.resolve(E2E_DIR, "..");
/** Logs of the seven apps and the state of the current run (git-ignored). */
export const STACK_DIR = path.join(E2E_DIR, ".stack");
export const STATE_FILE = path.join(STACK_DIR, "run.json");

/**
 * The address the apps themselves use for server-to-server calls through the
 * gateway (hard-coded in packages/SDK/server-sdk), and so the port the
 * gateway has in development and CI.
 */
export const APP_GATEWAY_PORT = 3000;
/** Where the test gateway listens when port 3000 is already taken locally. */
export const FALLBACK_GATEWAY_PORT = Number(process.env.E2E_GATEWAY_PORT ?? 3443);

/**
 * The gateway (Nginx) the browser and the tests go through. Global set-up
 * chooses it (see ensureGateway in stack.ts) and passes it to the workers.
 */
export const gatewayOrigin = () =>
  process.env.E2E_GATEWAY_ORIGIN ?? `https://localhost:${APP_GATEWAY_PORT}`;
export const apiUrl = () => `${gatewayOrigin()}/api/v1`;

/**
 * The auth API on its own port (APPS below). The gateway answers 404 to the
 * routes that answer or take tokens in their body (login, sign-up, refresh,
 * logout, email confirmation, password reset; nginx/conf.d/default.conf),
 * so the tests call those here, as the Next server does (AUTH_API_URL).
 */
export const directAuthApiUrl = () => "http://localhost:4001/api/v1";

/** The auth API paths (under /api/v1) the gateway closes. */
export const GATEWAY_CLOSED_AUTH_PATH =
  /^\/auth\/auth\/(classic\/login|classic\/sign-up|refresh|logout|email\/confirm|password\/forgot|password\/reset)\/?$/i;

/** Where a test sends a call to `path` (under /api/v1): the gateway, or the auth API itself. */
export const apiBaseFor = (path: string) =>
  GATEWAY_CLOSED_AUTH_PATH.test(path) ? directAuthApiUrl() : apiUrl();

/**
 * The disposable test MongoDB of dev-env/docker-compose.test.yml (port 27018).
 * The developer's database on 27017 is never used. These credentials are the
 * test-only values committed in that compose file.
 */
export const TEST_DATABASE = {
  host: "127.0.0.1",
  port: 27018,
  user: "test-root",
  password: "test-only-password",
} as const;

export const TEST_COMPOSE = {
  project: "dental-clinic-test",
  file: path.join(REPO_ROOT, "dev-env", "docker-compose.test.yml"),
  databaseContainer: "dental-clinic-test-database",
  gatewayContainer: "dental-clinic-test-gateway",
  mailContainer: "dental-clinic-test-mail",
} as const;

/**
 * The test mail catcher of dev-env/docker-compose.test.yml (Mailpit): the
 * notifications API under test sends here, never anywhere else, and the
 * tests read what arrived through its HTTP API. The development catcher
 * (1025, 8025) is never used.
 */
export const TEST_MAIL = {
  host: "127.0.0.1",
  smtpPort: 1026,
  apiPort: 8026,
} as const;
export const mailApiUrl = () => `http://${TEST_MAIL.host}:${TEST_MAIL.apiPort}/api/v1`;

/**
 * ACCESS_TOKEN_LIFETIME_SECONDS of the stack under test: one minute instead
 * of the default 15, so expiry and renewal happen during the run. It must
 * stay well above the auth API's 30-second grace period and the apps'
 * 10-second renewal margin.
 */
export const ACCESS_TOKEN_LIFETIME_SECONDS = 60;

/** JWT_SECRET_KEY of the APIs and of the Next app (the same variable in both). */
export const TEST_JWT_SECRET = "e2e-test-only-jwt-secret-NOT-A-REAL-SECRET";

/**
 * RATE_LIMIT_LOGIN_PER_EMAIL of the stack under test: the auth API's default
 * (failed logins per email and address in 15 minutes). The address-wide
 * limits are raised in stack.ts.
 */
export const LOGIN_LIMIT_PER_EMAIL = 5;

/** The root (GOD) account the auth API seeds at its first boot. */
export const TEST_ADMIN = {
  email: "e2e-admin@example.test",
  username: "e2e-admin",
  password: "e2e-admin-test-only-password",
} as const;

/** Every database a run creates is named `e2e_<runId>_<api>`. */
export const DATABASE_NAME_PREFIX = "e2e_";
export type ApiName = "auth" | "patients" | "medical_histories" | "practices" | "notifications";

export const databaseName = (runId: string, api: ApiName) =>
  `${DATABASE_NAME_PREFIX}${runId}_${api}`;

export const runDatabasePrefix = (runId: string) =>
  `${DATABASE_NAME_PREFIX}${runId}_`;

export type AppDefinition = {
  name: string;
  /** Workspace folder, relative to the repo root. */
  dir: string;
  port: number;
  api?: ApiName;
};

/** The seven processes of `pnpm start`, each started with its own `start` script. */
export const APPS: readonly AppDefinition[] = [
  { name: "auth API", dir: "apps/APIs/auth", port: 4001, api: "auth" },
  { name: "patients API", dir: "apps/APIs/patients", port: 4005, api: "patients" },
  {
    name: "medical-histories API",
    dir: "apps/APIs/medical-histories",
    port: 4006,
    api: "medical_histories",
  },
  { name: "practices API", dir: "apps/APIs/practices", port: 4007, api: "practices" },
  // Reached by the other APIs only, never through the gateway.
  {
    name: "notifications API",
    dir: "apps/APIs/notifications",
    port: 4008,
    api: "notifications",
  },
  { name: "client (Next)", dir: "apps/client", port: 3001 },
  { name: "dashboard (Vite)", dir: "apps/dashboard", port: 3002 },
];

/** Read in the test workers; set by global setup. */
/**
 * The practice the practices API creates at its first start, and the practice
 * the seeded administrator belongs to. Must equal FIRST_PRACTICE_ID in
 * packages/node/shared-types/practices.ts (this workspace does not depend on it).
 */
export const FIRST_PRACTICE_ID = "000000000000000000000001";

export const runId = (): string => {
  const id = process.env.E2E_RUN_ID;
  if (!id) throw new Error("E2E_RUN_ID is not set: run the tests with `pnpm test:e2e`");
  return id;
};
