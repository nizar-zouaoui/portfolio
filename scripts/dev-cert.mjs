#!/usr/bin/env node
/**
 * Generates the development TLS certificate of this machine (`pnpm certs`).
 *
 * Writes nginx/cert/localhost3000.crt and nginx/cert/localhost3000.key: one
 * self-signed certificate (EC P-256, 365 days, CN=localhost, subject
 * alternative names DNS:localhost, IP:127.0.0.1, IP:::1, usable as a TLS
 * server certificate only). The Nginx gateway mounts the folder and the
 * dashboard's Vite dev server reads it. Neither file is tracked by git.
 *
 * Idempotent: nothing happens while a certificate that covers localhost, matches
 * its key and is valid for at least 30 more days exists. Otherwise (missing,
 * unreadable, expired, about to expire) or with `--force` it is regenerated, and
 * the leftovers of the old root-CA flow in the folder are removed.
 *
 * openssl comes from PATH when there is one; otherwise it runs inside the
 * pinned Nginx image the gateway uses (read from dockerfiles/dockerfile.proxy-balancer),
 * which needs Docker. DEV_CERT_USE_DOCKER=1 forces the Docker route.
 *
 *   node scripts/dev-cert.mjs [--force] [--dir <folder>]
 *
 * Other scripts import `ensureDevCertificate` instead of spawning this file.
 */
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CERT_DIR = path.join(REPO_ROOT, "nginx", "cert");
export const CERT_NAME = "localhost3000.crt";
export const KEY_NAME = "localhost3000.key";

export const VALID_DAYS = 365;
/** A certificate with less validity left than this is replaced. */
export const RENEW_BEFORE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const DOCKERFILE = path.join(REPO_ROOT, "dockerfiles", "dockerfile.proxy-balancer");
/** Files of the old committed root-CA flow, removed when the certificate is regenerated. */
const STALE_FILES = [/^rootCA\..+$/, /\.csr$/, /^cert\.conf$/, /^csr\.conf$/];

/** The Nginx image of the gateway: the reference on the first FROM line of its Dockerfile. */
export const gatewayImage = () => {
  const text = fs.readFileSync(DOCKERFILE, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*FROM\s+(?:--\S+\s+)*(\S+)/i.exec(line);
    if (match) return match[1];
  }
  throw new Error(`No FROM line found in ${DOCKERFILE}.`);
};

/**
 * Whether the certificate in `dir` can be kept: { ok: true, validTo } or
 * { ok: false, reason }.
 */
export const certificateStatus = (dir = CERT_DIR, now = Date.now()) => {
  let cert;
  let key;
  try {
    cert = new crypto.X509Certificate(fs.readFileSync(path.join(dir, CERT_NAME)));
    key = crypto.createPrivateKey(fs.readFileSync(path.join(dir, KEY_NAME)));
  } catch (error) {
    const missing = error?.code === "ENOENT";
    return { ok: false, reason: missing ? "missing" : "unreadable" };
  }
  const validFrom = new Date(cert.validFrom).getTime();
  const validTo = new Date(cert.validTo).getTime();
  if (validFrom > now) return { ok: false, reason: "not valid yet" };
  if (validTo <= now) return { ok: false, reason: "expired" };
  if (validTo - now < RENEW_BEFORE_DAYS * DAY_MS)
    return { ok: false, reason: `expires in less than ${RENEW_BEFORE_DAYS} days` };
  if (!cert.checkPrivateKey(key)) return { ok: false, reason: "does not match its key" };
  if (!cert.checkHost("localhost") || !cert.checkIP("127.0.0.1"))
    return { ok: false, reason: "does not cover localhost and 127.0.0.1" };
  return { ok: true, validTo: new Date(validTo) };
};

/** Minimal OpenSSL config: the subject and the extensions of a TLS server certificate (not a CA). */
const OPENSSL_CONFIG = [
  "[req]",
  "distinguished_name = dn",
  "prompt = no",
  "x509_extensions = ext",
  "[dn]",
  "CN = localhost",
  "[ext]",
  "subjectAltName = DNS:localhost, IP:127.0.0.1, IP:::1",
  "keyUsage = critical, digitalSignature",
  "extendedKeyUsage = serverAuth",
  "basicConstraints = critical, CA:FALSE",
  "subjectKeyIdentifier = hash",
  "",
].join("\n");
const CONFIG_NAME = "openssl.cnf";

const OPENSSL_ARGS = (dir) => [
  "req",
  "-x509",
  "-newkey",
  "ec",
  "-pkeyopt",
  "ec_paramgen_curve:prime256v1",
  "-nodes",
  "-config",
  `${dir}/${CONFIG_NAME}`,
  "-keyout",
  `${dir}/${KEY_NAME}`,
  "-out",
  `${dir}/${CERT_NAME}`,
  "-days",
  String(VALID_DAYS),
];

const hasCommand = (command, args) =>
  spawnSync(command, args, { stdio: "ignore", windowsHide: true }).status === 0;

/** Runs openssl to write key and certificate into `workDir`; returns the route used. */
const runOpenssl = (workDir) => {
  fs.writeFileSync(path.join(workDir, CONFIG_NAME), OPENSSL_CONFIG);
  const forceDocker = ["1", "true"].includes(process.env.DEV_CERT_USE_DOCKER ?? "");
  if (!forceDocker && hasCommand("openssl", ["version"])) {
    execFileSync(
      "openssl",
      OPENSSL_ARGS(workDir.replaceAll(path.sep, "/")),
      { stdio: ["ignore", "ignore", "pipe"], windowsHide: true }
    );
    return "openssl";
  }
  if (!hasCommand("docker", ["version", "--format", "{{.Client.Version}}"]))
    throw new Error(
      "Neither openssl nor Docker was found on this machine. Install one of them " +
        "(OpenSSL: https://www.openssl.org, Docker: https://docs.docker.com/get-docker/) " +
        "and run `pnpm certs` again."
    );
  const image = gatewayImage();
  const user =
    typeof process.getuid === "function" ? ["--user", `${process.getuid()}:${process.getgid()}`] : [];
  // The folder is passed as a plain absolute path (a Windows path on Windows).
  execFileSync(
    "docker",
    [
      "run",
      "--rm",
      ...user,
      "-v",
      `${workDir}:/out`,
      "--entrypoint",
      "openssl",
      image,
      ...OPENSSL_ARGS("/out"),
    ],
    { stdio: ["ignore", "ignore", "pipe"], windowsHide: true, env: { ...process.env, MSYS_NO_PATHCONV: "1" } }
  );
  return `docker (openssl in ${image})`;
};

/**
 * Makes sure a valid certificate exists in `dir`. Returns
 * { action: "kept" | "generated", reason?, route?, validTo, certPath, keyPath }.
 */
export const ensureDevCertificate = ({ force = false, dir = CERT_DIR, log = console.log } = {}) => {
  const certPath = path.join(dir, CERT_NAME);
  const keyPath = path.join(dir, KEY_NAME);
  const status = certificateStatus(dir);
  if (status.ok && !force) {
    log(
      `Development certificate is valid until ${status.validTo.toISOString().slice(0, 10)}: ${certPath}`
    );
    return { action: "kept", validTo: status.validTo, certPath, keyPath };
  }
  const reason = force ? "--force" : status.reason;

  fs.mkdirSync(dir, { recursive: true });
  // Generate beside the final place, then move into it, so a failed run never
  // leaves a certificate without its key.
  const workDir = fs.mkdtempSync(path.join(dir, ".tmp-"));
  let route;
  try {
    try {
      route = runOpenssl(workDir);
    } catch (error) {
      if (error.stderr?.length)
        throw new Error(`Generating the certificate failed:\n${error.stderr.toString().trim()}`);
      throw error;
    }
    if (process.platform !== "win32") fs.chmodSync(path.join(workDir, KEY_NAME), 0o600);
    fs.renameSync(path.join(workDir, KEY_NAME), keyPath);
    fs.renameSync(path.join(workDir, CERT_NAME), certPath);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
  if (process.platform !== "win32") fs.chmodSync(certPath, 0o644);

  const removed = [];
  for (const entry of fs.readdirSync(dir)) {
    if (STALE_FILES.some((pattern) => pattern.test(entry))) {
      fs.rmSync(path.join(dir, entry), { force: true });
      removed.push(entry);
    }
  }

  const final = certificateStatus(dir);
  if (!final.ok) throw new Error(`The generated certificate is not usable (${final.reason}).`);
  log(
    `Generated a development certificate (${reason}) with ${route}, valid until ` +
      `${final.validTo.toISOString().slice(0, 10)}:\n  ${certPath}\n  ${keyPath}`
  );
  if (removed.length) log(`Removed leftovers of the old certificate set: ${removed.join(", ")}`);
  log(
    "It is self-signed for this machine only: browsers warn about it until you trust it " +
      "(optional, see nginx/README.md). Never share or commit these files."
  );
  return { action: "generated", reason, route, validTo: final.validTo, certPath, keyPath };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const dirIndex = args.indexOf("--dir");
  const known = new Set(["--force", "--dir"]);
  const unknown = args.filter((arg, i) => !known.has(arg) && (dirIndex === -1 || i !== dirIndex + 1));
  if (unknown.length || (dirIndex !== -1 && !args[dirIndex + 1])) {
    console.error("Usage: node scripts/dev-cert.mjs [--force] [--dir <folder>]");
    process.exit(2);
  }
  try {
    ensureDevCertificate({
      force: args.includes("--force"),
      dir: dirIndex === -1 ? CERT_DIR : path.resolve(args[dirIndex + 1]),
    });
  } catch (error) {
    console.error(`\n${error.message}`);
    process.exit(1);
  }
}
