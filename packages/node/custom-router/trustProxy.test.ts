import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_TRUSTED_PROXIES,
  isTrustedProxy,
  trustedProxyList,
  trustProxyFromEnv,
  unmapIPv4,
} from "./trustProxy";

/** An app that answers the client address Express computed. */
const appWith = (env: NodeJS.ProcessEnv) => {
  const app = express();
  app.set("trust proxy", trustProxyFromEnv(env));
  app.get("/ip", (req, res) => {
    res.json({ ip: req.ip });
  });
  return app;
};

const ipSeenBy = async (env: NodeJS.ProcessEnv, forwardedFor?: string) => {
  const call = request(appWith(env)).get("/ip");
  if (forwardedFor !== undefined) call.set("X-Forwarded-For", forwardedFor);
  const response = await call;
  return unmapIPv4((response.body as { ip: string }).ip);
};

describe("trustedProxyList", () => {
  it("knows loopback, addresses and ranges of both families", () => {
    const list = trustedProxyList("loopback, 10.1.2.3, 172.16.0.0/12, fd00::/8, 2001:db8::1");
    for (const address of [
      "127.0.0.1",
      "127.9.9.9",
      "::1",
      "::ffff:127.0.0.1",
      "10.1.2.3",
      "172.17.0.1",
      "172.31.255.255",
      "fd12::1",
      "2001:db8::1",
    ])
      expect(isTrustedProxy(list, address), address).toBe(true);
    for (const address of [
      "10.1.2.4",
      "172.32.0.1",
      "192.168.1.10",
      "8.8.8.8",
      "2001:db8::2",
      "not-an-ip",
      "",
    ])
      expect(isTrustedProxy(list, address), address).toBe(false);
  });

  it("trusts nothing for none", () => {
    expect(isTrustedProxy(trustedProxyList("none"), "127.0.0.1")).toBe(false);
  });

  it("refuses an entry it does not understand", () => {
    for (const entry of ["localhost", "10.0.0.0/33", "10.0.0.0/x", "1.2.3.4/8/9", "300.1.1.1"])
      expect(() => trustedProxyList(entry), entry).toThrow(/TRUSTED_PROXIES/);
  });

  it("defaults to loopback and Docker's bridge range", () => {
    expect(DEFAULT_TRUSTED_PROXIES).toBe("loopback,172.16.0.0/12");
    const trust = trustProxyFromEnv({});
    expect(trust("::ffff:127.0.0.1", 0)).toBe(true);
    expect(trust("172.18.0.2", 0)).toBe(true);
    expect(trust("192.168.1.10", 0)).toBe(false);
  });

  it("never trusts a hop beyond the connection", () => {
    const trust = trustProxyFromEnv({});
    expect(trust("127.0.0.1", 1)).toBe(false);
    expect(trust("172.18.0.2", 2)).toBe(false);
  });
});

describe("req.ip behind the gateway (supertest connects from loopback)", () => {
  it("is the connection address when there is no X-Forwarded-For", async () => {
    expect(await ipSeenBy({})).toBe("127.0.0.1");
  });

  it("is the address the gateway added (the last X-Forwarded-For entry)", async () => {
    expect(await ipSeenBy({}, "203.0.113.7")).toBe("203.0.113.7");
  });

  it("ignores what the client put in X-Forwarded-For before the gateway's entry", async () => {
    // $proxy_add_x_forwarded_for = "<client's own header>, <address Nginx saw>"
    expect(await ipSeenBy({}, "198.51.100.1, 10.0.0.1, 203.0.113.7")).toBe(
      "203.0.113.7"
    );
  });

  it("ignores X-Forwarded-For when the connection is not from a trusted proxy", async () => {
    expect(await ipSeenBy({ TRUSTED_PROXIES: "none" }, "203.0.113.7")).toBe(
      "127.0.0.1"
    );
    expect(await ipSeenBy({ TRUSTED_PROXIES: "172.16.0.0/12" }, "203.0.113.7")).toBe(
      "127.0.0.1"
    );
  });
});
