/**
 * postJson against a real HTTP server on a free loopback port (never one of
 * the stack's ports).
 */
import http, { IncomingMessage, ServerResponse } from "node:http";
import { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { postJson } from "./httpJson";

type Handler = (req: IncomingMessage, body: string, res: ServerResponse) => void;

let server: http.Server | undefined;

const serve = async (handler: Handler) => {
  server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => handler(req, Buffer.concat(chunks).toString("utf8"), res));
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
};

afterEach(async () => {
  if (!server) return;
  server.closeAllConnections();
  await new Promise((resolve) => server!.close(resolve));
  server = undefined;
});

describe("postJson", () => {
  it("posts the body as JSON with the headers and answers status and parsed body", async () => {
    let seen: { method?: string; url?: string; headers?: http.IncomingHttpHeaders; body?: string } = {};
    const origin = await serve((req, body, res) => {
      seen = { method: req.method, url: req.url, headers: req.headers, body };
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ done: true }));
    });

    const response = await postJson(
      `${origin}/users/abc/practice-membership`,
      { practiceId: "p1" },
      { headers: { Authorization: "Bearer t" } }
    );

    expect(response).toEqual({ status: 200, body: { done: true } });
    expect(seen.method).toBe("POST");
    expect(seen.url).toBe("/users/abc/practice-membership");
    expect(seen.headers?.authorization).toBe("Bearer t");
    expect(seen.headers?.["content-type"]).toBe("application/json");
    expect(JSON.parse(seen.body!)).toEqual({ practiceId: "p1" });
  });

  it("answers an error status with its body instead of rejecting", async () => {
    const origin = await serve((_req, _body, res) => {
      res.writeHead(409, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "taken" }));
    });

    await expect(postJson(origin, {})).resolves.toEqual({
      status: 409,
      body: { message: "taken" },
    });
  });

  it("keeps a body that is not JSON as text", async () => {
    const origin = await serve((_req, _body, res) => {
      res.writeHead(200);
      res.end("OK");
    });

    await expect(postJson(origin, {})).resolves.toEqual({ status: 200, body: "OK" });
  });

  it("rejects when nothing answers within the timeout", async () => {
    const origin = await serve(() => {
      // Never answers.
    });

    await expect(postJson(origin, {}, { timeoutMs: 100 })).rejects.toThrow(
      /within 100 ms/
    );
  });

  it("rejects when the connection is refused", async () => {
    const origin = await serve((_req, _body, res) => res.end());
    server!.closeAllConnections();
    await new Promise((resolve) => server!.close(resolve));
    server = undefined;

    await expect(postJson(origin, {}, { timeoutMs: 2000 })).rejects.toThrow();
  });
});
