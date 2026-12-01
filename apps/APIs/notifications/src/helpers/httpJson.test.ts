import { createServer, IncomingMessage, Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";

import { messageOf, requestJson } from "./httpJson";

let server: Server | undefined;
afterEach(
  () =>
    new Promise<void>((resolve) => {
      server?.closeAllConnections();
      if (server) server.close(() => resolve());
      else resolve();
      server = undefined;
    })
);

/** A local server; resolves with its origin. */
const serve = (handler: (req: IncomingMessage, body: string, res: import("node:http").ServerResponse) => void) =>
  new Promise<string>((resolve) => {
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => handler(req, Buffer.concat(chunks).toString("utf8"), res));
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server!.address() as { port: number };
      resolve(`http://127.0.0.1:${port}`);
    });
  });

describe("requestJson", () => {
  it("POSTs JSON and parses a JSON answer, whatever the status", async () => {
    let seen: { method?: string; url?: string; body?: string; type?: string; auth?: string } = {};
    const origin = await serve((req, body, res) => {
      seen = { method: req.method, url: req.url, body, type: req.headers["content-type"], auth: req.headers.authorization };
      res.writeHead(422, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "Nope" }));
    });

    const response = await requestJson(`${origin}/emails`, {
      method: "POST",
      body: { a: 1 },
      headers: { Authorization: "Bearer t" },
    });

    expect(response).toEqual({ status: 422, body: { message: "Nope" } });
    expect(seen).toEqual({
      method: "POST",
      url: "/emails",
      body: '{"a":1}',
      type: "application/json",
      auth: "Bearer t",
    });
  });

  it("GETs without a body by default", async () => {
    let seen: { method?: string; body?: string } = {};
    const origin = await serve((req, body, res) => {
      seen = { method: req.method, body };
      res.end("plain");
    });

    expect(await requestJson(`${origin}/x`)).toEqual({ status: 200, body: "plain" });
    expect(seen).toEqual({ method: "GET", body: "" });
  });

  it("gives up after the timeout", async () => {
    const origin = await serve(() => undefined);

    await expect(requestJson(`${origin}/slow`, { timeoutMs: 100 })).rejects.toThrow("within 100 ms");
  });
});

describe("messageOf", () => {
  it("reads the message of an error body, or the body as text", () => {
    expect(messageOf({ message: "Bad" })).toBe("Bad");
    expect(messageOf("text")).toBe("text");
  });
});
