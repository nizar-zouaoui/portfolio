// @vitest-environment node
import { signToken } from "testing/jwt";
import { afterEach, describe, expect, it, vi } from "vitest";

import verifyJwt, { verifiedJwtPayload } from "helpers/verify-jwt";

const SECRET = "test-secret";

afterEach(() => vi.useRealTimers());

describe("verifyJwt", () => {
  it("accepts a token signed with the secret", async () => {
    expect(await verifyJwt(await signToken({ secret: SECRET }), SECRET)).toBe(
      true
    );
  });

  it("rejects a token signed with another secret", async () => {
    expect(await verifyJwt(await signToken({ secret: "other" }), SECRET)).toBe(
      false
    );
  });

  it("rejects a token whose payload was changed after signing", async () => {
    const token = await signToken({ secret: SECRET });
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ userId: "admin", exp: 9999999999 })
    ).toString("base64url");
    expect(await verifyJwt(`${header}.${forged}.${signature}`, SECRET)).toBe(
      false
    );
  });

  it("rejects a correctly signed token without exp (every token this system issues expires)", async () => {
    const token = await signToken({ secret: SECRET, exp: null });
    expect(await verifyJwt(token, SECRET)).toBe(false);
    expect(await verifiedJwtPayload(token, SECRET, { allowExpired: true })).toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await signToken({
      secret: SECRET,
      exp: Math.floor(Date.now() / 1000) - 10,
    });
    expect(await verifyJwt(token, SECRET)).toBe(false);
  });

  it("accepts a token until its exp and rejects it from then on", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
    const exp = Math.floor(Date.now() / 1000) + 60;
    const token = await signToken({ secret: SECRET, exp });
    expect(await verifyJwt(token, SECRET)).toBe(true);
    vi.setSystemTime(new Date("2030-01-01T00:01:00Z"));
    expect(await verifyJwt(token, SECRET)).toBe(false);
  });

  it("rejects an exp that is not a number", async () => {
    const token = await signToken({
      secret: SECRET,
      exp: null,
      payload: { exp: "tomorrow" },
    });
    expect(await verifyJwt(token, SECRET)).toBe(false);
  });

  it.each(["none", "HS512", "RS256", "hs256"])(
    "rejects a token whose header algorithm is %s, even with a valid signature",
    async (alg) => {
      const token = await signToken({
        secret: SECRET,
        header: { alg, typ: "JWT" },
      });
      expect(await verifyJwt(token, SECRET)).toBe(false);
    }
  );

  it("rejects a header without an algorithm", async () => {
    const token = await signToken({ secret: SECRET, header: { typ: "JWT" } });
    expect(await verifyJwt(token, SECRET)).toBe(false);
  });

  it.each([
    "",
    "abc",
    "a.b",
    "a.b.c.d",
    "..",
    "a..c",
    "!!!.!!!.!!!",
    "e30.e30.%%%",
  ])("returns false, without throwing, for the malformed token %j", async (token) => {
    await expect(verifyJwt(token, SECRET)).resolves.toBe(false);
  });

  it("returns false when the header is not JSON", async () => {
    const bad = Buffer.from("not json").toString("base64url");
    await expect(verifyJwt(`${bad}.e30.e30`, SECRET)).resolves.toBe(false);
  });

  it("returns false for a token that is not a string", async () => {
    await expect(verifyJwt(undefined as never, SECRET)).resolves.toBe(false);
  });

  it("returns false when the secret is empty", async () => {
    const token = await signToken({ secret: "" }).catch(() => "a.b.c");
    await expect(verifyJwt(token, "")).resolves.toBe(false);
  });
});
