import { DEFAULTS, loadConfig } from "config";
import { describe, expect, it } from "vitest";

const PRODUCTION = {
  NODE_ENV: "production",
  SMTP_HOST: "smtp.example.test",
  SMTP_FROM: "Dentini <no-reply@example.test>",
  SMTP_USER: "mailer",
  SMTP_PASSWORD: "a-test-only-password",
  BASE_URL: "https://dentini.example.test",
};

describe("outside production", () => {
  it("sends to the local mail catcher without credentials or TLS by default", () => {
    const config = loadConfig({});

    expect(config.isProduction).toBe(false);
    expect(config.smtp).toEqual({
      host: "127.0.0.1",
      port: 1025,
      tls: "off",
      from: "Dentini <no-reply@dentini.localhost>",
      connectionTimeoutMs: 10_000,
      greetingTimeoutMs: 10_000,
      socketTimeoutMs: 30_000,
    });
    expect(config.linksBaseUrl).toBe("https://localhost:3000/");
    expect(config.worker).toEqual({
      pollIntervalMs: DEFAULTS.EMAIL_POLL_INTERVAL_MS,
      maxAttempts: DEFAULTS.EMAIL_MAX_ATTEMPTS,
      retryBaseDelayMs: DEFAULTS.EMAIL_RETRY_BASE_DELAY_MS,
      retryMaxDelayMs: DEFAULTS.EMAIL_RETRY_MAX_DELAY_MS,
      leaseMs: DEFAULTS.EMAIL_LEASE_MS,
    });
  });

  it("treats blank variables as unset", () => {
    const config = loadConfig({ SMTP_HOST: " ", SMTP_USER: "", SMTP_PASSWORD: "", SMTP_PORT: "" });

    expect(config.smtp.host).toBe("127.0.0.1");
    expect(config.smtp.port).toBe(1025);
    expect(config.smtp).not.toHaveProperty("auth");
  });

  it("reads every setting from the environment", () => {
    const config = loadConfig({
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "1026",
      SMTP_USER: "user",
      SMTP_PASSWORD: "pass",
      SMTP_TLS: "STARTTLS",
      SMTP_FROM: "Clinic <mail@example.test>",
      BASE_URL: "https://clinic.example.test/app",
      EMAIL_POLL_INTERVAL_MS: "5000",
      EMAIL_MAX_ATTEMPTS: "3",
      EMAIL_RETRY_BASE_DELAY_MS: "1000",
      EMAIL_RETRY_MAX_DELAY_MS: "8000",
      EMAIL_LEASE_MS: "60000",
    });

    expect(config.smtp).toMatchObject({
      port: 1026,
      auth: { user: "user", pass: "pass" },
      tls: "starttls",
      from: "Clinic <mail@example.test>",
    });
    expect(config.linksBaseUrl).toBe("https://clinic.example.test/app/");
    expect(config.worker).toEqual({
      pollIntervalMs: 5000,
      maxAttempts: 3,
      retryBaseDelayMs: 1000,
      retryMaxDelayMs: 8000,
      leaseMs: 60000,
    });
  });

  it("uses port 465 by default for TLS from the first byte", () => {
    expect(loadConfig({ SMTP_TLS: "tls" }).smtp.port).toBe(465);
  });

  it.each([
    [{ SMTP_PORT: "0" }, "SMTP_PORT"],
    [{ SMTP_PORT: "abc" }, "SMTP_PORT"],
    [{ SMTP_TLS: "maybe" }, "SMTP_TLS"],
    [{ EMAIL_MAX_ATTEMPTS: "0" }, "EMAIL_MAX_ATTEMPTS"],
    [{ EMAIL_POLL_INTERVAL_MS: "1.5" }, "EMAIL_POLL_INTERVAL_MS"],
    [{ EMAIL_RETRY_BASE_DELAY_MS: "5000", EMAIL_RETRY_MAX_DELAY_MS: "1000" }, "EMAIL_RETRY_MAX_DELAY_MS"],
    [{ BASE_URL: "not a url" }, "BASE_URL"],
    [{ BASE_URL: "ftp://example.test" }, "BASE_URL"],
    [{ SMTP_USER: "user" }, "SMTP_USER and SMTP_PASSWORD"],
    [{ SMTP_PASSWORD: "pass" }, "SMTP_USER and SMTP_PASSWORD"],
    [{ SMTP_FROM: "Dentini <a@example.test>\r\nBcc: b@example.test" }, "SMTP_FROM"],
  ])("refuses %o", (env, name) => {
    expect(() => loadConfig(env)).toThrow(name);
  });
});

describe("in production", () => {
  it("starts with complete settings, STARTTLS required by default", () => {
    const config = loadConfig(PRODUCTION);

    expect(config.isProduction).toBe(true);
    expect(config.smtp).toMatchObject({
      host: "smtp.example.test",
      port: 1025,
      tls: "starttls",
      auth: { user: "mailer", pass: "a-test-only-password" },
    });
  });

  it("accepts TLS from the first byte", () => {
    expect(loadConfig({ ...PRODUCTION, SMTP_TLS: "tls" }).smtp).toMatchObject({ tls: "tls", port: 465 });
  });

  it.each(["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD", "BASE_URL"])(
    "refuses to start without %s",
    (name) => {
      const env: Record<string, string | undefined> = { ...PRODUCTION, [name]: undefined };

      expect(() => loadConfig(env)).toThrow(`${name} is not set`);
    }
  );

  it.each(["http://dentini.example.test", "HTTP://dentini.example.test/app", "  http://dentini.example.test  "])(
    "refuses to start in production with the plain http address %j (links carry one-time tokens)",
    (BASE_URL) => {
      expect(() => loadConfig({ ...PRODUCTION, BASE_URL })).toThrow("BASE_URL must be an https: address in production");
    }
  );

  it("takes an https address in production, and still takes http outside production", () => {
    expect(loadConfig({ ...PRODUCTION, BASE_URL: "https://dentini.example.test/app" }).linksBaseUrl).toBe(
      "https://dentini.example.test/app/"
    );
    expect(loadConfig({ BASE_URL: "http://localhost:3000" }).linksBaseUrl).toBe("http://localhost:3000/");
  });

  it("refuses to start with TLS off", () => {
    expect(() => loadConfig({ ...PRODUCTION, SMTP_TLS: "off" })).toThrow("TLS is required");
  });

  it("names every missing setting at once and never repeats a value", () => {
    let message = "";
    try {
      loadConfig({ NODE_ENV: "production", SMTP_PASSWORD: "a-test-only-password", SMTP_TLS: "off" });
    } catch (error) {
      message = (error as Error).message;
    }

    for (const name of ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "BASE_URL", "SMTP_TLS"])
      expect(message).toContain(name);
    expect(message).not.toContain("a-test-only-password");
  });
});
