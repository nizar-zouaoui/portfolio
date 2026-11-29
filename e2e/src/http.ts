/**
 * Minimal HTTP(S) client for global set-up and teardown, where Playwright's
 * request fixture is not available. It only ever talks to localhost, whose
 * development certificate is self-signed, so certificate checks are off.
 */
import { createHash } from "node:crypto";
import http from "node:http";
import https from "node:https";
import net from "node:net";

export type HttpResponse = {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  json: <T = unknown>() => T;
};

export const httpRequest = (
  url: string,
  {
    method = "GET",
    body,
    headers = {},
    timeoutMs = 10_000,
  }: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    timeoutMs?: number;
  } = {}
): Promise<HttpResponse> =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) {
      reject(new Error(`refusing to call a non-local address: ${target.host}`));
      return;
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const client = target.protocol === "https:" ? https : http;
    const req = client.request(
      target,
      {
        method,
        rejectUnauthorized: false,
        headers: {
          ...(payload
            ? {
                "content-type": "application/json",
                "content-length": Buffer.byteLength(payload).toString(),
              }
            : {}),
          ...headers,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: text,
            json: <T>() => JSON.parse(text) as T,
          });
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error(`timeout calling ${url}`)));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });

/** True when something accepts TCP connections on host:port. */
export const isListening = (port: number, host: string, timeoutMs = 1000) =>
  new Promise<boolean>((resolve) => {
    const socket = net.connect({ port, host });
    const done = (result: boolean) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("error", () => done(false));
    socket.once("connect", () => done(true));
  });

/** Listening on IPv4 or IPv6 loopback. */
export const isPortInUse = async (port: number) =>
  (await isListening(port, "127.0.0.1")) || (await isListening(port, "::1"));

/** The browser sends the SHA-256 hex digest of the typed password (D11). */
export const clientPasswordDigest = (password: string) =>
  createHash("sha256").update(password).digest("hex");

/** Polls `check` until it returns a value other than undefined, or times out. */
export const waitFor = async <T>(
  description: string,
  check: () => Promise<T | undefined>,
  { timeoutMs, intervalMs = 500 }: { timeoutMs: number; intervalMs?: number }
): Promise<T> => {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const result = await check();
      if (result !== undefined) return result;
    } catch (error) {
      lastError = error;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  const reason =
    lastError instanceof Error ? ` (last error: ${lastError.message})` : "";
  throw new Error(`timed out after ${timeoutMs / 1000}s waiting for ${description}${reason}`);
};
