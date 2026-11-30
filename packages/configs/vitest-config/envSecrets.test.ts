/**
 * Repository check: no source file may read a secret from a variable that a
 * bundler puts into browser code. Next inlines every `NEXT_PUBLIC_*` and Vite
 * every `VITE_*` variable that client code references, so a name with one of
 * those prefixes that looks like a secret (SECRET, KEY, TOKEN, PASSWORD) is a
 * leak waiting to happen, wherever it is referenced.
 *
 * Scans apps/ and packages/ (and their .env.example files), skipping tests,
 * node_modules and build output.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SCANNED_ROOTS = ["apps", "packages"];

const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  ".next",
  ".turbo",
  "build",
  "dist",
  "coverage",
  "test-results",
  "playwright-report",
]);
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const TEST_FILE = /\.(?:int\.)?test\.[cm]?[jt]sx?$/;

/** A browser-exposed prefix followed by a name that contains a secret-like word. */
const EXPOSED_SECRET_NAME =
  /(?:NEXT_PUBLIC_|VITE_)[A-Z0-9_]*(?:SECRET|KEY|TOKEN|PASSWORD)[A-Z0-9_]*/;
const name = EXPOSED_SECRET_NAME.source;

/**
 * Ways code reads an environment variable: `process.env.X`,
 * `import.meta.env.X`, `env.X`, `env["X"]`, and destructuring
 * `const { X } = process.env` (or `import.meta.env`).
 */
const REFERENCES = [
  new RegExp(`\\benv\\s*(?:\\?\\.|\\.)\\s*(${name})\\b`, "g"),
  new RegExp(`\\benv\\s*(?:\\?\\.)?\\[\\s*["'\`](${name})["'\`]\\s*\\]`, "g"),
  new RegExp(`\\{([^{}]*\\b${name}\\b[^{}]*)\\}\\s*=\\s*(?:process|import\\.meta)\\.env\\b`, "g"),
];
/** A definition in a .env.example file: `NAME=value` at the start of a line. */
const ENV_FILE_DEFINITION = new RegExp(`^\\s*(?:export\\s+)?(${name})\\s*=`, "gm");

export const exposedSecretReferences = (source: string, envFile = false): string[] => {
  const found = new Set<string>();
  for (const pattern of envFile ? [ENV_FILE_DEFINITION] : REFERENCES)
    for (const match of source.matchAll(pattern)) {
      const names = match[1].match(new RegExp(name, "g")) ?? [];
      for (const variable of names) found.add(variable);
    }
  return [...found];
};

const walk = (directory: string, files: string[] = []): string[] => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name) && !entry.name.startsWith("."))
        walk(path.join(directory, entry.name), files);
    } else if (
      (SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name)) ||
      entry.name === ".env.example"
    ) {
      files.push(path.join(directory, entry.name));
    }
  }
  return files;
};

/** Hidden directories (.next, .turbo, ...) are skipped; .env.example files are scanned. */
const scannedFiles = () => {
  const files: string[] = [];
  for (const root of SCANNED_ROOTS) {
    walk(path.join(REPO_ROOT, root), files);
  }
  return files;
};

describe("exposedSecretReferences", () => {
  it("finds a secret-like NEXT_PUBLIC_ or VITE_ variable however it is read", () => {
    expect(exposedSecretReferences("const s = process.env.NEXT_PUBLIC_JWT_SECRET_KEY;")).toEqual([
      "NEXT_PUBLIC_JWT_SECRET_KEY",
    ]);
    expect(exposedSecretReferences("fetch(x, { headers: { a: import.meta.env.VITE_API_TOKEN } })")).toEqual([
      "VITE_API_TOKEN",
    ]);
    expect(exposedSecretReferences('const p = process.env["VITE_DB_PASSWORD"];')).toEqual([
      "VITE_DB_PASSWORD",
    ]);
    expect(exposedSecretReferences("const p = env?.NEXT_PUBLIC_STRIPE_KEY;")).toEqual([
      "NEXT_PUBLIC_STRIPE_KEY",
    ]);
    expect(
      exposedSecretReferences("const { NEXT_PUBLIC_BASE_URL, NEXT_PUBLIC_MAP_KEY } = process.env;")
    ).toEqual(["NEXT_PUBLIC_MAP_KEY"]);
  });

  it("finds a definition in a .env.example file", () => {
    expect(
      exposedSecretReferences("A=1\nNEXT_PUBLIC_JWT_SECRET_KEY=x\n# VITE_TOKEN=commented\n", true)
    ).toEqual(["NEXT_PUBLIC_JWT_SECRET_KEY"]);
  });

  it("ignores names that are not secret-like, other prefixes and plain text", () => {
    expect(
      exposedSecretReferences(
        [
          "process.env.NEXT_PUBLIC_BASE_URL",
          "process.env.NEXT_PUBLIC_JWT_EXPIRES_IN",
          "import.meta.env.VITE_JWT_EXPIRES_IN",
          "process.env.ACCESS_TOKEN_LIFETIME_SECONDS",
          "process.env.JWT_SECRET_KEY",
          'const message = "rename NEXT_PUBLIC_JWT_SECRET_KEY to JWT_SECRET_KEY";',
        ].join("\n")
      )
    ).toEqual([]);
  });
});

describe("the repository", () => {
  it("scans the apps and packages, including their .env.example files", () => {
    const files = scannedFiles().map((file) => path.relative(REPO_ROOT, file).split(path.sep).join("/"));
    expect(files).toContain("apps/client/src/helpers/authStatus.server.ts");
    expect(files).toContain("apps/dashboard/src/contexts/AuthContext/session-management.ts");
    expect(files).toContain("packages/node/route-protection/secureJWT.ts");
    expect(files).toContain("apps/client/.env.example");
    expect(files.some((file) => /node_modules|\.test\./.test(file))).toBe(false);
  });

  it("has no source file that reads a secret from a NEXT_PUBLIC_ or VITE_ variable", () => {
    const offenders = scannedFiles().flatMap((file) =>
      exposedSecretReferences(fs.readFileSync(file, "utf8"), path.basename(file) === ".env.example").map(
        (variable) => `${path.relative(REPO_ROOT, file)}: ${variable}`
      )
    );
    expect(offenders).toEqual([]);
  });

  it("reads the client's JWT secret in a module that cannot be bundled for the browser", () => {
    const source = fs.readFileSync(
      path.join(REPO_ROOT, "apps/client/src/helpers/authStatus.server.ts"),
      "utf8"
    );
    expect(source).toMatch(/^import "server-only";$/m);
    expect(source).toMatch(/env\.JWT_SECRET_KEY\b/);
  });
});
