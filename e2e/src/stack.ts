/**
 * Starts and stops the stack under test: the test database, mail catcher and
 * gateway when they are missing, and the seven apps on their usual ports,
 * configured only through environment variables (test database, test mail
 * catcher, test secret, test admin).
 *
 * Global set-up calls `startStack`, global teardown `stopStack`. Playwright's
 * `webServer` is not used: Playwright stops web servers only after global
 * teardown, and on Windows with a forced kill, so the teardown could neither
 * verify that every port is free nor drop the databases after the apps have
 * stopped writing to them.
 */
import { ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import {
  ACCESS_TOKEN_LIFETIME_SECONDS,
  APP_GATEWAY_PORT,
  APPS,
  databaseName,
  FALLBACK_GATEWAY_PORT,
  gatewayOrigin,
  LOGIN_LIMIT_PER_EMAIL,
  REPO_ROOT,
  runDatabasePrefix,
  STACK_DIR,
  STATE_FILE,
  TEST_ADMIN,
  TEST_COMPOSE,
  TEST_DATABASE,
  TEST_JWT_SECRET,
  TEST_MAIL,
} from "./config";
import { dropDatabasesWithPrefix, listDatabaseNames, withTestServer } from "./db";
import { httpRequest, isPortInUse, waitFor } from "./http";

const isWindows = process.platform === "win32";
const log = (message: string) => console.log(`[e2e stack] ${message}`);

export type RunState = {
  runId: string;
  /** The Playwright process that owns the run. */
  ownerPid: number;
  startedAt: string;
  /** Root process of each app (pnpm), killed with its whole tree. */
  pids: number[];
  /** Processes that listened on the app ports once the stack was up. */
  listenerPids: number[];
  startedDatabase: boolean;
  startedGateway: boolean;
  /** Absent in the state of a run from before the mail catcher. */
  startedMail?: boolean;
};

export const readState = (): RunState | undefined => {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) as RunState;
  } catch {
    return undefined;
  }
};

const writeState = (state: RunState) => {
  fs.mkdirSync(STACK_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
};

// ---------------------------------------------------------------- docker ---

const docker = (args: string[], options: { quiet?: boolean } = {}) =>
  execFileSync("docker", args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    stdio: options.quiet ? ["ignore", "pipe", "pipe"] : ["ignore", "pipe", "inherit"],
  }).trim();

const compose = (args: string[], env: Record<string, string> = {}) =>
  execFileSync("docker", ["compose", "-p", TEST_COMPOSE.project, "-f", TEST_COMPOSE.file, ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();

const isContainerRunning = (name: string) => {
  try {
    return docker(["inspect", "-f", "{{.State.Running}}", name], { quiet: true }) === "true";
  } catch {
    return false;
  }
};

const assertDockerRunning = () => {
  try {
    docker(["version", "--format", "{{.Server.Version}}"], { quiet: true });
  } catch {
    throw new Error(
      "Docker is not running. Start Docker (Docker Desktop on Windows and macOS); " +
        "the end-to-end tests need it for the test database."
    );
  }
};

// ---------------------------------------------------------------- ports ----

/** PID and name of the process listening on a port (Windows only, best effort). */
const describeListener = (port: number): string => {
  if (!isWindows) return "";
  const pids = listeningPids([port]);
  if (pids.length === 0) return "";
  try {
    const name = execFileSync("tasklist", ["/FI", `PID eq ${pids[0]}`, "/FO", "CSV", "/NH"], {
      encoding: "utf8",
    })
      .split(",")[0]
      ?.replace(/"/g, "");
    return ` by PID ${pids[0]} (${name})`;
  } catch {
    return ` by PID ${pids[0]}`;
  }
};

/**
 * Room for the output of `netstat -ano`: a busy machine lists tens of
 * thousands of connections, over execFileSync's 1 MB default (ENOBUFS).
 */
const NETSTAT_MAX_BUFFER = 64 * 1024 * 1024;

/** PIDs listening on the given ports, from `netstat -ano` (Windows). */
const listeningPids = (ports: number[]): number[] => {
  if (!isWindows) return [];
  const options = { encoding: "utf8", maxBuffer: NETSTAT_MAX_BUFFER } as const;
  const output = execFileSync("netstat", ["-ano", "-p", "TCP"], options);
  const ipv6 = execFileSync("netstat", ["-ano", "-p", "TCPv6"], options);
  const pids = new Set<number>();
  for (const line of `${output}\n${ipv6}`.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5 || parts[3] !== "LISTENING") continue;
    const port = Number(parts[1].slice(parts[1].lastIndexOf(":") + 1));
    if (ports.includes(port)) pids.add(Number(parts[4]));
  }
  return [...pids].filter((pid) => pid > 0);
};

const busyPorts = async () => {
  const busy: string[] = [];
  for (const app of APPS) {
    if (await isPortInUse(app.port))
      busy.push(`  - ${app.port} (${app.name}) is in use${describeListener(app.port)}`);
  }
  return busy;
};

export const assertPortsFree = async () => {
  const busy = await busyPorts();
  if (busy.length > 0)
    throw new Error(
      [
        "The end-to-end tests start their own stack on the development ports, but some are taken:",
        ...busy,
        "Stop your development stack (`pnpm start`) or whatever holds these ports, then run",
        "`pnpm test:e2e` again. The tests never run against a stack they did not start.",
      ].join("\n")
    );
};

// ------------------------------------------------------- database, gateway ---

const ensureTestDatabase = (): boolean => {
  if (isContainerRunning(TEST_COMPOSE.databaseContainer)) {
    log(`test database ${TEST_COMPOSE.databaseContainer} is already running`);
    return false;
  }
  log("starting the test database (compose project dental-clinic-test)");
  compose(["up", "-d", "--wait", "database"]);
  return true;
};

/** The test mail catcher (Mailpit, SMTP 1026, API 8026); returns whether this run started it. */
const ensureTestMail = (): boolean => {
  if (isContainerRunning(TEST_COMPOSE.mailContainer)) {
    log(`test mail catcher ${TEST_COMPOSE.mailContainer} is already running`);
    return false;
  }
  log("starting the test mail catcher (compose project dental-clinic-test)");
  compose(["up", "-d", "--wait", "mail"]);
  return true;
};

/**
 * Chooses the gateway and sets E2E_GATEWAY_ORIGIN. Returns whether this run
 * started the test gateway.
 *
 * By default the run starts the test project's gateway, built from the
 * repo's current Nginx config, so the config under test is the one in the
 * tree rather than whatever image the developer last built:
 * - on port 3000 when it is free (CI, or no development gateway running);
 * - otherwise on E2E_GATEWAY_PORT (3443). The browser and the tests then use
 *   it, while the apps' own server-to-server calls still go to port 3000,
 *   which must then be an Nginx gateway (locally the developer's
 *   dev-env-web-1, used read-only; it holds no data).
 * E2E_GATEWAY=existing uses the gateway on port 3000 as it is, read-only.
 */
const ensureGateway = async (): Promise<boolean> => {
  const appPortBusy = await isPortInUse(APP_GATEWAY_PORT);
  if (appPortBusy && !(await probeGateway(appOrigin())))
    throw new Error(
      `Port ${APP_GATEWAY_PORT} is taken by something that is not the Nginx gateway. The apps ` +
        "call each other through it, so free it before running the end-to-end tests."
    );

  if (process.env.E2E_GATEWAY !== "existing" && isContainerRunning(TEST_COMPOSE.gatewayContainer)) {
    // Started by someone else, for example the CI workflow: use it as it is.
    const published = docker(["port", TEST_COMPOSE.gatewayContainer, "443/tcp"], { quiet: true });
    const port = Number(published.split(/\r?\n/)[0].split(":").pop());
    const origin = `https://localhost:${port}`;
    await waitFor("the running test gateway", () => probeGateway(origin), { timeoutMs: 30_000 });
    process.env.E2E_GATEWAY_ORIGIN = origin;
    log(`using the test gateway that is already running on port ${port}`);
    return false;
  }

  if (process.env.E2E_GATEWAY === "existing") {
    if (!appPortBusy)
      throw new Error(`E2E_GATEWAY=existing, but no gateway listens on port ${APP_GATEWAY_PORT}.`);
    process.env.E2E_GATEWAY_ORIGIN = appOrigin();
    log(`using the gateway already on port ${APP_GATEWAY_PORT} as it is (read-only)`);
    return false;
  }

  const port = appPortBusy ? FALLBACK_GATEWAY_PORT : APP_GATEWAY_PORT;
  if (appPortBusy && (await isPortInUse(port)) && !isContainerRunning(TEST_COMPOSE.gatewayContainer))
    throw new Error(`Port ${port} (E2E_GATEWAY_PORT) is taken; choose another free port.`);
  log(
    `starting the test gateway (${TEST_COMPOSE.gatewayContainer}) on port ${port}` +
      (appPortBusy
        ? `; port ${APP_GATEWAY_PORT} is taken by another gateway, which the apps' own calls use`
        : "")
  );
  compose(["--profile", "gateway", "up", "-d", "--wait", "--build", "gateway"], {
    E2E_GATEWAY_PORT: String(port),
  });
  const origin = `https://localhost:${port}`;
  await waitFor("the test gateway", () => probeGateway(origin), { timeoutMs: 30_000 });
  process.env.E2E_GATEWAY_ORIGIN = origin;
  return true;
};

const appOrigin = () => `https://localhost:${APP_GATEWAY_PORT}`;

const probeGateway = async (origin: string) => {
  try {
    const res = await httpRequest(`${origin}/api/v1/auth/e2e-gateway-probe`, {
      timeoutMs: 5000,
    });
    return String(res.headers.server ?? "").startsWith("nginx") ? "nginx" : undefined;
  } catch {
    return undefined;
  }
};

// ------------------------------------------------------------------ apps ----

/** The gateway origins of this run: port 3000 and, when it differs, the test gateway's. */
const corsOrigins = () =>
  [...new Set([`https://localhost:${APP_GATEWAY_PORT}`, gatewayOrigin()])].join(",");

const databaseUri = (name: string) =>
  `mongodb://${TEST_DATABASE.host}:${TEST_DATABASE.port}/${name}?authSource=admin`;

/**
 * The complete configuration of one app. Every variable named in the
 * `.env.example` files is set here, so none can come from the developer's
 * `.env` files (process environment wins over them).
 */
export const appEnvironment = (
  runId: string,
  app: (typeof APPS)[number]
): NodeJS.ProcessEnv => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    NO_COLOR: "1",
    FORCE_COLOR: "0",
    // Root .env.example
    JWT_SECRET_KEY: TEST_JWT_SECRET,
    // Access tokens live one minute here (15 minutes by default), so the
    // suite runs through renewals all the time: pages, the dashboard and the
    // tests' API sessions keep working after their access token expired.
    ACCESS_TOKEN_LIFETIME_SECONDS: String(ACCESS_TOKEN_LIFETIME_SECONDS),
    JWT_ISSUER: "medical-app",
    JWT_AUDIENCE: "medical-app-users",
    DATABASE_USER: TEST_DATABASE.user,
    DATABASE_PASSWORD: TEST_DATABASE.password,
    USER_EMAIL: TEST_ADMIN.email,
    USER_USERNAME: TEST_ADMIN.username,
    USER_PASSWORD: TEST_ADMIN.password,
    BASE_URL: `https://localhost:${APP_GATEWAY_PORT}`,
    NEXT_PUBLIC_BASE_URL: `https://localhost:${APP_GATEWAY_PORT}`,
    // Browsers call the APIs through the gateway the tests use, on the same
    // origin as the pages (the SDK uses the relative /api in the browser), so
    // the suite needs no CORS header; both gateway origins are listed anyway,
    // so the allow-list matches the stack. Server-to-server calls (port 3000)
    // and the tests' own API calls send no Origin.
    CORS_ORIGINS: corsOrigins(),
    TRUSTED_PROXIES: "loopback,172.16.0.0/12",
    // apps/client/.env.example: the client reads JWT_SECRET_KEY, set above,
    // and calls the auth API itself (login, sign-up, renewals) on its own
    // port, not through the gateway, forwarding the browser's address.
    AUTH_API_URL: "http://localhost:4001/api",
    // apps/APIs/auth/.env.example. One run signs up and logs in many accounts
    // from one address (the host, as the gateway sees it), so the
    // address-wide limits are set out of reach. The per-email limit keeps its
    // default: every test account is unique, and the rate limit test relies
    // on it.
    RATE_LIMIT_LOGIN_PER_EMAIL: String(LOGIN_LIMIT_PER_EMAIL),
    RATE_LIMIT_LOGIN_PER_ADDRESS: "1000000",
    RATE_LIMIT_LOGIN_WINDOW_MINUTES: "15",
    RATE_LIMIT_SIGN_UP_PER_ADDRESS: "1000000",
    RATE_LIMIT_SIGN_UP_WINDOW_MINUTES: "60",
    // Failed refreshes per address: every server-side renewal of the Next
    // app reaches the auth API from the same address, so out of reach too.
    RATE_LIMIT_REFRESH_PER_ADDRESS: "1000000",
    RATE_LIMIT_REFRESH_WINDOW_MINUTES: "15",
    SESSION_LIFETIME_DAYS: "30",
    SESSION_MAX_LIFETIME_DAYS: "90",
    // Email links: the address-wide limits are out of reach (every browser
    // of the run is one address); the per-account limit keeps its default.
    RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS: "1000000",
    RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES: "15",
    RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT: "3",
    RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS: "1000000",
    RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES: "60",
    EMAIL_CONFIRMATION_LINK_HOURS: "24",
    // Password reset: the address-wide limits are out of reach too; the
    // per-email limit keeps its default (every test account is unique).
    RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL: "3",
    RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS: "1000000",
    RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES: "60",
    RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS: "1000000",
    RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES: "15",
    PASSWORD_RESET_LINK_MINUTES: "30",
    // apps/APIs/notifications/.env.example: mail goes to the test mail
    // catcher only, without credentials or TLS (the isolation guard checks
    // it), and a failed send is retried after one second, not 30.
    SMTP_HOST: TEST_MAIL.host,
    SMTP_PORT: String(TEST_MAIL.smtpPort),
    SMTP_USER: "",
    SMTP_PASSWORD: "",
    SMTP_TLS: "off",
    SMTP_FROM: "Dentini e2e <no-reply@dentini.test>",
    EMAIL_POLL_INTERVAL_MS: "2000",
    EMAIL_MAX_ATTEMPTS: "3",
    EMAIL_RETRY_BASE_DELAY_MS: "1000",
    EMAIL_RETRY_MAX_DELAY_MS: "5000",
    EMAIL_LEASE_MS: "60000",
    // apps/APIs/medical-histories/.env.example: the booking emails. The
    // reminder keeps its 24 hours; the job passes every 2 seconds (60 by
    // default), so a due reminder goes out within the test's wait, and a
    // failed queueing is tried again after one second.
    REMINDER_HOURS_BEFORE: "24",
    BOOKING_EMAILS_POLL_INTERVAL_MS: "2000",
    BOOKING_EMAILS_RETRY_BASE_DELAY_MS: "1000",
    BOOKING_EMAILS_RETRY_MAX_DELAY_MS: "5000",
    BOOKING_EMAILS_LEASE_MS: "60000",
    // apps/APIs/*/.env.example
    PORT: String(app.port),
    // Not a database URI for the frontends: a value that cannot connect.
    DATABASE_URI: app.api
      ? databaseUri(databaseName(runId, app.api))
      : "mongodb://invalid.invalid:1/e2e-frontend-has-no-database",
  };
  // Turbo's own variables would make a nested turbo think it runs inside a task.
  for (const key of Object.keys(env)) if (key.startsWith("TURBO_")) delete env[key];
  return env;
};

/** Static check before anything starts: every API points at the run's test databases. */
const assertConfiguration = (runId: string) => {
  const prefix = runDatabasePrefix(runId);
  for (const app of APPS) {
    if (!app.api) continue;
    const uri = new URL(appEnvironment(runId, app).DATABASE_URI!);
    const name = uri.pathname.slice(1);
    if (
      uri.hostname !== TEST_DATABASE.host ||
      Number(uri.port) !== TEST_DATABASE.port ||
      !name.startsWith(prefix)
    )
      throw new Error(`${app.name} would not use the run's test database (${uri.host}/${name})`);
  }
  const problem = mailConfigurationProblem(runId);
  if (problem) throw new Error(problem);
};

/**
 * Why the notifications API of this run would not send to the test mail
 * catcher only, or undefined when it does: its SMTP host and port must be
 * the test catcher's, with no credentials, no TLS and not in production.
 */
export const mailConfigurationProblem = (runId: string): string | undefined => {
  const app = APPS.find((candidate) => candidate.api === "notifications");
  if (!app) return "the notifications API is not part of the stack under test";
  const env = appEnvironment(runId, app);
  if (env.NODE_ENV === "production") return "the notifications API would run in production mode";
  if (env.SMTP_HOST !== TEST_MAIL.host || env.SMTP_PORT !== String(TEST_MAIL.smtpPort))
    return (
      `the notifications API would send mail to ${env.SMTP_HOST}:${env.SMTP_PORT}, ` +
      `not to the test mail catcher on ${TEST_MAIL.host}:${TEST_MAIL.smtpPort}`
    );
  if (env.SMTP_USER || env.SMTP_PASSWORD || env.SMTP_TLS !== "off")
    return "the notifications API would log in to its SMTP server or use TLS; the test mail catcher takes neither";
  return undefined;
};

const pnpmCommand = (): { command: string; args: string[]; shell: boolean } => {
  const execPath = process.env.npm_execpath;
  if (execPath && /pnpm\.(c?js|mjs)$/.test(execPath))
    return { command: process.execPath, args: [execPath], shell: false };
  return { command: "pnpm", args: [], shell: isWindows };
};

const startApp = (runId: string, app: (typeof APPS)[number]): ChildProcess => {
  const logDir = path.join(STACK_DIR, "logs");
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, `${path.basename(app.dir)}.log`);
  const out = fs.openSync(logFile, "w");
  const { command, args, shell } = pnpmCommand();
  // With a shell, one command line (Node deprecates arguments with shell: true).
  const child = spawn(shell ? `${command} run start` : command, shell ? [] : [...args, "run", "start"], {
    cwd: path.join(REPO_ROOT, app.dir),
    env: appEnvironment(runId, app),
    stdio: ["ignore", out, out],
    shell,
    windowsHide: true,
    // On Linux and macOS the app gets its own process group, killed as a whole.
    detached: !isWindows,
  });
  fs.closeSync(out);
  child.on("error", (error) => log(`${app.name} failed to start: ${error.message}`));
  return child;
};

const tail = (file: string, lines = 25) => {
  try {
    return fs.readFileSync(file, "utf8").split(/\r?\n/).slice(-lines).join("\n");
  } catch {
    return "(no log)";
  }
};

const waitForApps = async (children: Map<string, ChildProcess>) => {
  const deadline = 180_000;
  await Promise.all(
    APPS.map(async (app) => {
      const child = children.get(app.name)!;
      try {
        await waitFor(
          `${app.name} on port ${app.port}`,
          async () => {
            if (child.exitCode !== null)
              throw new Error(`${app.name} exited with code ${child.exitCode}`);
            const protocol = app.port === 3002 ? "https" : "http";
            const pathname = app.api
              ? `/api/v1/${app.api === "medical_histories" ? "medical-histories" : app.api}/e2e-ready`
              : app.port === 3002
                ? "/dashboard/"
                : "/about-us";
            const res = await httpRequest(`${protocol}://localhost:${app.port}${pathname}`, {
              timeoutMs: 120_000,
            });
            // An API answers its JSON 404 only after it has connected to the database.
            if (app.api) return res.status === 404 && res.body.includes("Route not found") ? true : undefined;
            return res.status === 200 ? true : undefined;
          },
          { timeoutMs: deadline, intervalMs: 500 }
        );
      } catch (error) {
        const file = path.join(STACK_DIR, "logs", `${path.basename(app.dir)}.log`);
        throw new Error(
          `${(error as Error).message}\n--- last lines of ${path.relative(REPO_ROOT, file)} ---\n${tail(file)}`,
          { cause: error }
        );
      }
    })
  );
};

/** Compiles the pages once, so the first test does not pay for it. */
const warmUp = async () => {
  for (const pathname of ["/", "/about-us", "/login", "/sign-up", "/dashboard/", "/api/session"]) {
    await httpRequest(`${gatewayOrigin()}${pathname}`, { timeoutMs: 120_000 });
  }
};

// ----------------------------------------------------------------- start ----

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * A run that was killed before its teardown (Ctrl+C twice, a closed
 * terminal) leaves its state file and maybe its apps. When the Playwright
 * process that owned it is gone, that run is cleaned up first; when it is
 * still alive, another run is active and this one stops.
 */
const recoverInterruptedRun = async () => {
  const stale = readState();
  if (!stale) return;
  if (stale.ownerPid !== process.pid && isAlive(stale.ownerPid))
    throw new Error(
      `Another end-to-end run (${stale.runId}, Playwright PID ${stale.ownerPid}) is still active. ` +
        "Wait for it to finish; two runs cannot share the app ports."
    );
  log(`cleaning up the interrupted run ${stale.runId}`);
  await stopStack(stale, { interrupted: true });
};

/**
 * The gateway mounts the development certificate and the dashboard's Vite
 * server reads it, so it has to exist before either starts. scripts/dev-cert.mjs
 * (`pnpm certs`) does nothing when a valid one is already there, and
 * otherwise generates one (openssl, or openssl inside the gateway's Nginx image).
 */
const ensureDevCertificate = () => {
  log("making sure the development TLS certificate exists (pnpm certs)");
  try {
    execFileSync(process.execPath, [path.join(REPO_ROOT, "scripts", "dev-cert.mjs")], {
      stdio: "inherit",
    });
  } catch {
    throw new Error("Could not create the development TLS certificate; see the message above.");
  }
};

export const startStack = async (runId: string): Promise<RunState> => {
  assertDockerRunning();
  await recoverInterruptedRun();
  await assertPortsFree();
  assertConfiguration(runId);
  ensureDevCertificate();

  const state: RunState = {
    runId,
    ownerPid: process.pid,
    startedAt: new Date().toISOString(),
    pids: [],
    listenerPids: [],
    startedDatabase: false,
    startedGateway: false,
    startedMail: false,
  };
  writeState(state);

  try {
    state.startedDatabase = ensureTestDatabase();
    writeState(state);
    state.startedMail = ensureTestMail();
    writeState(state);
    state.startedGateway = await ensureGateway();
    writeState(state);

    await withTestServer(async (connection) => {
      const leftovers = (await listDatabaseNames(connection)).filter((name) => name.startsWith("e2e_"));
      if (leftovers.length > 0)
        log(`note: databases of earlier runs remain on the test server: ${leftovers.join(", ")}`);
    });

    log(`run ${runId}: starting ${APPS.map((a) => a.name).join(", ")}`);
    const children = new Map<string, ChildProcess>();
    for (const app of APPS) {
      const child = startApp(runId, app);
      children.set(app.name, child);
      if (child.pid) state.pids.push(child.pid);
    }
    writeState(state);

    await waitForApps(children);
    state.listenerPids = listeningPids(APPS.map((a) => a.port));
    writeState(state);
    log("apps are up; compiling the pages");
    await warmUp();
    return state;
  } catch (error) {
    await stopStack(state).catch((stopError) =>
      log(`clean-up after the failed start also failed: ${(stopError as Error).message}`)
    );
    throw error;
  }
};

// ------------------------------------------------------------------ stop ----

const killTree = (pid: number) => {
  try {
    if (isWindows) {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-pid, "SIGKILL");
    }
  } catch {
    // Already gone.
  }
};

/**
 * Stops a run's stack. With `interrupted`, the run is an earlier one whose owner
 * died; its recorded PIDs may have been reused since, so only processes that
 * still listen on the app ports under a recorded PID are killed.
 */
export const stopStack = async (
  state: RunState | undefined = readState(),
  { interrupted = false }: { interrupted?: boolean } = {}
) => {
  if (!state) return;
  const problems: string[] = [];
  const listening = listeningPids(APPS.map((a) => a.port));

  if (interrupted) {
    for (const pid of state.listenerPids.filter((p) => listening.includes(p))) killTree(pid);
  } else {
    for (const pid of state.pids) killTree(pid);
    // On Windows a child can outlive its parent (and so escape taskkill /T):
    // kill whatever still listens on the seven ports. They were free when this
    // run started and it has held them since, so whatever is there is its own.
    for (const pid of [...state.listenerPids, ...listening]) killTree(pid);
  }

  // For an interrupted run, the port check of the new run reports what is left.
  if (!interrupted) {
    try {
      await waitFor(
        "the app ports to be free",
        async () => ((await busyPorts()).length === 0 ? true : undefined),
        { timeoutMs: 20_000 }
      );
      log(`ports ${APPS.map((a) => a.port).join(", ")} are free`);
    } catch {
      problems.push(`ports still in use after teardown:\n${(await busyPorts()).join("\n")}`);
    }
  }

  const prefix = runDatabasePrefix(state.runId);
  try {
    await withTestServer(async (connection) => {
      const dropped = await dropDatabasesWithPrefix(connection, prefix);
      const remaining = (await listDatabaseNames(connection)).filter((n) => n.startsWith(prefix));
      if (remaining.length > 0) problems.push(`databases not dropped: ${remaining.join(", ")}`);
      else log(`dropped ${dropped.length} databases (${prefix}*); none with that prefix remains`);
    });
  } catch (error) {
    problems.push(`could not drop the run's databases: ${(error as Error).message}`);
  }

  if (state.startedGateway) {
    try {
      // Kept next to the apps' logs, for failures that involve the proxy.
      const { stdout, stderr } = spawnSync("docker", ["logs", TEST_COMPOSE.gatewayContainer], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      });
      const logs = `${stdout}
--- error log ---
${stderr}`;
      fs.mkdirSync(path.join(STACK_DIR, "logs"), { recursive: true });
      fs.writeFileSync(path.join(STACK_DIR, "logs", "gateway.log"), logs);
    } catch {
      // The logs are a convenience.
    }
    log("removing the test gateway this run started");
    compose(["--profile", "gateway", "rm", "--stop", "--force", "gateway"], {
      E2E_GATEWAY_PORT: String(new URL(gatewayOrigin()).port),
    });
  }
  if (state.startedDatabase) {
    log("removing the test database this run started");
    compose(["rm", "--stop", "--force", "--volumes", "database"]);
  }
  if (state.startedMail) {
    log("removing the test mail catcher this run started");
    compose(["rm", "--stop", "--force", "--volumes", "mail"]);
  }

  fs.rmSync(STATE_FILE, { force: true });
  if (problems.length > 0) throw new Error(`end-to-end teardown: ${problems.join("\n")}`);
};
