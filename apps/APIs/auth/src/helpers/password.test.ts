import { createHash, scrypt, ScryptOptions } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

// Spies that keep the real implementation, so calls can be inspected.
vi.mock("node:crypto", { spy: true });

import {
  burnPasswordCheck,
  hashPassword,
  isLegacyPasswordHash,
  KEY_LENGTH,
  SALT_BYTES,
  SCRYPT_PARAMS,
  verifyPassword,
} from "./password";

const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");

describe("hashPassword", () => {
  it("encodes the algorithm, the parameters, a salt and a hash", async () => {
    const stored = await hashPassword("secret");

    expect(stored).toMatch(
      /^scrypt\$N=16384,r=8,p=5\$[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{86}==$/
    );
  });

  it("uses a new salt every time", async () => {
    const [first, second] = await Promise.all([
      hashPassword("secret"),
      hashPassword("secret"),
    ]);

    expect(first).not.toBe(second);
  });

  it("does not contain the password", async () => {
    const password = digest("secret");

    expect(await hashPassword(password)).not.toContain(password);
  });
});

describe("verifyPassword", () => {
  it("accepts the right password", async () => {
    const stored = await hashPassword("secret");

    expect(await verifyPassword("secret", stored)).toEqual({
      valid: true,
      needsRehash: false,
    });
  });

  it("rejects a wrong password", async () => {
    const stored = await hashPassword("secret");

    expect(await verifyPassword("Secret", stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("asks for a re-hash when the parameters are older", async () => {
    const stored = await hashPassword("secret", { N: 1024, r: 8, p: 1 });

    expect(await verifyPassword("secret", stored)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it("accepts a matching legacy digest and asks for a re-hash", async () => {
    const legacy = digest("secret");

    expect(await verifyPassword(legacy, legacy)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it("rejects a legacy digest that does not match", async () => {
    expect(await verifyPassword(digest("other"), digest("secret"))).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("rejects a value of another length against a legacy digest", async () => {
    expect((await verifyPassword("short", digest("secret"))).valid).toBe(false);
  });

  it.each([
    ["an empty value", ""],
    ["an unknown scheme", "bcrypt$2b$10$abc"],
    ["N that is not a power of two", "scrypt$N=1000,r=8,p=1$c2FsdA==$aGFzaA=="],
    ["N beyond the bound", `scrypt$N=${2 ** 21},r=8,p=1$c2FsdA==$aGFzaA==`],
    ["p beyond the bound", "scrypt$N=1024,r=8,p=99$c2FsdA==$aGFzaA=="],
    ["a missing hash", "scrypt$N=1024,r=8,p=1$c2FsdA==$"],
  ])("rejects a stored value with %s", async (_case, stored) => {
    expect(await verifyPassword("secret", stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });
});

describe("isLegacyPasswordHash", () => {
  it("recognises a bare SHA-256 hex digest", () => {
    expect(isLegacyPasswordHash(digest("x"))).toBe(true);
  });

  it("does not take a scrypt hash for a legacy one", async () => {
    expect(isLegacyPasswordHash(await hashPassword("x"))).toBe(false);
  });
});

describe("burnPasswordCheck", () => {
  it("runs exactly one scrypt computation with the current parameters", async () => {
    // The first call also creates the throwaway hash; measure the second.
    await burnPasswordCheck("warm-up");
    vi.mocked(scrypt).mockClear();

    await burnPasswordCheck("anything");

    expect(scrypt).toHaveBeenCalledOnce();
    const [password, salt, keyLength, options] = vi.mocked(scrypt).mock
      .calls[0] as unknown as [string, Buffer, number, ScryptOptions];
    expect(password).toBe("anything");
    expect(salt).toHaveLength(SALT_BYTES);
    expect(keyLength).toBe(KEY_LENGTH);
    expect(options).toMatchObject(SCRYPT_PARAMS);
  });

  it("uses the same parameters as a real password check", async () => {
    const stored = await hashPassword("x");
    vi.mocked(scrypt).mockClear();
    await verifyPassword("x", stored);
    const checkOptions = vi.mocked(scrypt).mock.calls[0][3];
    vi.mocked(scrypt).mockClear();

    await burnPasswordCheck("y");

    expect(vi.mocked(scrypt).mock.calls[0][3]).toEqual(checkOptions);
  });
});
