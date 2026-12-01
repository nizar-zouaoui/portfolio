import { loadConfig } from "config";
import { describe, expect, it } from "vitest";

import { transportOptions } from "./mailer";

describe("transportOptions", () => {
  it("never lets content read a file or fetch a URL, and allows one recipient", () => {
    const options = transportOptions(loadConfig({}).smtp);

    expect(options).toMatchObject({
      disableFileAccess: true,
      disableUrlAccess: true,
      maxRecipients: 1,
    });
  });

  it("sets the connection, greeting and socket timeouts", () => {
    expect(transportOptions(loadConfig({}).smtp)).toMatchObject({
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
    });
  });

  it("talks plain SMTP to the local mail catcher, without credentials", () => {
    const options = transportOptions(loadConfig({}).smtp);

    expect(options).toMatchObject({
      host: "127.0.0.1",
      port: 1025,
      secure: false,
      requireTLS: false,
      ignoreTLS: true,
    });
    expect(options).not.toHaveProperty("auth");
  });

  it("requires STARTTLS, checks certificates and logs in with the credentials", () => {
    const options = transportOptions(
      loadConfig({ SMTP_TLS: "starttls", SMTP_USER: "u", SMTP_PASSWORD: "p" }).smtp
    );

    expect(options).toMatchObject({
      secure: false,
      requireTLS: true,
      ignoreTLS: false,
      tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
      auth: { user: "u", pass: "p" },
    });
  });

  it("uses TLS from the first byte when asked", () => {
    expect(transportOptions(loadConfig({ SMTP_TLS: "tls" }).smtp)).toMatchObject({
      port: 465,
      secure: true,
      ignoreTLS: false,
    });
  });
});
