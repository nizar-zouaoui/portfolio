import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import verifyJwt from "helpers/verify-jwt";

const sign = (secret: string) => {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: "1" })}`;
  const signature = createHmac("sha256", secret)
    .update(unsigned)
    .digest("base64url");
  return `${unsigned}.${signature}`;
};

describe("verifyJwt", () => {
  it("accepts a token signed with the secret", async () => {
    expect(await verifyJwt(sign("secret"), "secret")).toBe(true);
  });

  it("rejects a token signed with another secret", async () => {
    expect(await verifyJwt(sign("other"), "secret")).toBe(false);
  });
});
