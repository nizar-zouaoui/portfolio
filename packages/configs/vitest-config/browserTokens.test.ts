/**
 * Repository check (P29): no token is readable by browser JavaScript. Browser
 * code may not read a token cookie, mention the readable token cookie of
 * earlier versions (API_TOKEN) or set an Authorization header: the APIs take
 * the access token from the httpOnly AUTH_SESSION cookie, which the browser
 * sends by itself, and the Next server keeps both tokens on its side.
 *
 * Browser code is:
 * - apps/client/src, except server code: route handlers (route.ts), the
 *   proxy (proxy.ts) and every module that imports "server-only" or
 *   "next/headers" (Next refuses to bundle those for the browser);
 * - apps/dashboard/src (a single-page app, all of it runs in the browser);
 * - packages/browser;
 * - the SDKs the browser uses (packages/SDK/*). The ApiSDK of server-sdk is
 *   shared by the Next server, which does send a Bearer token: its one
 *   Authorization line must stay behind the `!isBrowser()` guard, and its
 *   browser behaviour is tested in packages/SDK/server-sdk/index.test.ts.
 * Tests and test helpers are skipped.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SKIPPED_DIRECTORIES = new Set(["node_modules", ".next", ".turbo", "build", "dist", "coverage", "testing"]);
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const TEST_FILE = /\.(?:int\.)?test\.[cm]?[jt]sx?$/;

const walk = (directory: string, files: string[] = []): string[] => {
  if (!fs.existsSync(directory)) return files;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name) && !entry.name.startsWith("."))
        walk(path.join(directory, entry.name), files);
    } else if (SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name)) {
      files.push(path.join(directory, entry.name));
    }
  }
  return files;
};

const read = (file: string) => fs.readFileSync(file, "utf8");
const relative = (file: string) => path.relative(REPO_ROOT, file).replace(/\\/g, "/");

/** Server modules of the Next client: never bundled for the browser. */
export const isClientServerModule = (file: string, source: string) =>
  /[\\/]route\.[cm]?[jt]sx?$/.test(file) ||
  /[\\/]src[\\/]proxy\.[cm]?[jt]sx?$/.test(file) ||
  /^\s*import\s+["']server-only["'];?\s*$/m.test(source) ||
  /from\s+["']next\/headers["']/.test(source);

const browserFiles = () => {
  const client = walk(path.join(REPO_ROOT, "apps/client/src")).filter(
    (file) => !isClientServerModule(file, read(file))
  );
  const dashboard = walk(path.join(REPO_ROOT, "apps/dashboard/src"));
  const browserPackages = walk(path.join(REPO_ROOT, "packages/browser"));
  const sdks = walk(path.join(REPO_ROOT, "packages/SDK")).filter(
    (file) => !/vitest\.config/.test(file)
  );
  return { client, dashboard, browserPackages, sdks };
};

/** What browser code must not contain, with the reason. */
const FORBIDDEN: { pattern: RegExp; reason: string }[] = [
  { pattern: /\bAPI_TOKEN\b/, reason: "the readable token cookie of earlier versions" },
  { pattern: /\bAUTH_SESSION\b|\bACCESS_TOKEN_COOKIE\b/, reason: "the access token cookie (httpOnly)" },
  { pattern: /\bAUTH_REFRESH\b|\bREFRESH_TOKEN_COOKIE\b/, reason: "the refresh token cookie (httpOnly)" },
  { pattern: /\bAuthorization\b/, reason: "an Authorization header" },
  { pattern: /\bsetBearerToken\s*\(/, reason: "setting a bearer token" },
  { pattern: /\bBearer\s/, reason: "a bearer token" },
  { pattern: /\bverify-jwt\b|\bdecodeTokenPayload\b|\btokenPayload\b/, reason: "decoding a token" },
];

/** The server-sdk file that holds the guarded Bearer line for server code. */
const SERVER_SDK_INDEX = "packages/SDK/server-sdk/index.ts";
/** The auth SDK hands the Bearer token of a login to server code (the Next server); in a browser setBearerToken does nothing. */
const AUTH_SDK_INDEX = "packages/SDK/auth-sdk/index.ts";
/**
 * The notifications SDK is for server code only (the API has no gateway
 * route): it sets the calling service's own service token, through
 * setBearerToken, which does nothing in a browser.
 */
const NOTIFICATIONS_SDK_INDEX = "packages/SDK/notifications-sdk/index.ts";

export const violations = (files: string[], allow: (file: string) => string[] = () => []) => {
  const found: string[] = [];
  for (const file of files) {
    const name = relative(file);
    const source = read(file)
      // Comments explain what is not done; only code counts.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
    for (const { pattern, reason } of FORBIDDEN)
      if (pattern.test(source) && !allow(name).includes(reason)) found.push(`${name}: ${reason}`);
  }
  return found;
};

describe("browser code holds no token", () => {
  const files = browserFiles();

  it("finds the browser code", () => {
    expect(files.client.length).toBeGreaterThan(20);
    expect(files.dashboard.length).toBeGreaterThan(50);
    expect(files.browserPackages.length).toBeGreaterThan(10);
    expect(files.sdks.map(relative)).toContain(SERVER_SDK_INDEX);
    // The client's server modules are recognised as such.
    const serverOnly = walk(path.join(REPO_ROOT, "apps/client/src")).filter((file) =>
      isClientServerModule(file, read(file))
    );
    expect(serverOnly.map(relative)).toEqual(
      expect.arrayContaining([
        "apps/client/src/proxy.ts",
        "apps/client/src/app/api/session/route.ts",
        "apps/client/src/helpers/session-management/index.ts",
        "apps/client/src/helpers/session-management/cookies.ts",
        "apps/client/src/helpers/verify-jwt/index.ts",
        "apps/client/src/sdks/index.ts",
      ])
    );
  });

  it("in the client's browser code (pages, components, browser helpers)", () => {
    expect(violations(files.client)).toEqual([]);
  });

  it("in the dashboard", () => {
    expect(violations(files.dashboard)).toEqual([]);
  });

  it("in the browser packages", () => {
    expect(violations(files.browserPackages)).toEqual([]);
  });

  it("in the SDKs, apart from the server's guarded Bearer line", () => {
    const allow = (file: string) =>
      file === SERVER_SDK_INDEX
        ? ["an Authorization header", "a bearer token", "setting a bearer token"]
        : file === AUTH_SDK_INDEX ||
            file === NOTIFICATIONS_SDK_INDEX ||
            file === "packages/SDK/server-sdk/sdk.ts"
          ? ["setting a bearer token"]
          : [];
    expect(violations(files.sdks, allow)).toEqual([]);
  });

  it("the server-sdk sets Authorization only outside a browser", () => {
    const source = read(path.join(REPO_ROOT, SERVER_SDK_INDEX));
    const lines = source.split(/\r?\n/).filter((line) => /Authorization\s*=/.test(line));
    expect(lines).toHaveLength(1);
    expect(source).toMatch(/if \(token && !isBrowser\(\)\)\s*\n\s*this\.api\.defaults\.headers\.common\.Authorization = `Bearer \$\{token\}`;/);
    expect(source).toMatch(/if \(!isBrowser\(\)\) return config;\s*\n\s*config\.headers\.delete\("Authorization"\);/);
  });

  it("would catch a violation", () => {
    const sample = path.join(REPO_ROOT, "packages/configs/vitest-config/package.json");
    expect(violations([sample])).toEqual([]);
    const forbidden = ["document.cookie.includes('API_TOKEN')", "headers.Authorization = x", "get('AUTH_REFRESH')"];
    for (const line of forbidden)
      expect(FORBIDDEN.some(({ pattern }) => pattern.test(line)), line).toBe(true);
  });
});
