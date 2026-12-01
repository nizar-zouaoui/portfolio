/**
 * JSON over Node's own http/https client (no dependency), as the practices
 * API's helpers/httpJson.ts does for its calls to other APIs.
 *
 * Relative imports only: src/client (the queueEmail client other services
 * import as @nizar-repo/notifications/client) uses this file too, and the
 * path aliases of this package's tsconfig do not apply there.
 */
import http from "node:http";
import https from "node:https";

/** What the other API answered: any status, with the body parsed when it is JSON. */
export type JsonResponse = { status: number; body: unknown };

export type JsonRequestOptions = {
  method?: "GET" | "POST";
  /** Sent as JSON when given. */
  body?: unknown;
  headers?: Record<string, string>;
  /** The whole request gives up after this long without an answer. */
  timeoutMs?: number;
  /** For https: refuse a certificate that is not trusted (false for the dev gateway's). */
  rejectUnauthorized?: boolean;
};

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * Sends one request to `url` and resolves with the status and body whatever
 * the status is. Rejects when the request cannot be made, is cut off, or
 * takes longer than `timeoutMs`.
 */
export const requestJson = (
  url: string,
  {
    method = "GET",
    body,
    headers = {},
    timeoutMs = 10_000,
    rejectUnauthorized = true,
  }: JsonRequestOptions = {}
): Promise<JsonResponse> =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const client = target.protocol === "https:" ? https : http;
    const request = client.request(
      target,
      {
        method,
        headers: {
          ...headers,
          Accept: "application/json",
          ...(payload !== undefined && {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(payload),
          }),
        },
        ...(target.protocol === "https:" && { rejectUnauthorized }),
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode ?? 0,
            body: parse(Buffer.concat(chunks).toString("utf8")),
          })
        );
        response.on("error", reject);
      }
    );
    const timer = setTimeout(
      () => request.destroy(new Error(`No answer from ${target.origin} within ${timeoutMs} ms`)),
      timeoutMs
    );
    request.on("close", () => clearTimeout(timer));
    request.on("error", reject);
    request.end(payload);
  });

/** The `message` of an error body, or the body as text. */
export const messageOf = (body: unknown) =>
  body && typeof body === "object" && "message" in body
    ? String((body as { message: unknown }).message)
    : String(body);
