import { BinaryLike, createHash, scrypt, ScryptOptions } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Spies that keep the real implementation, so calls can be inspected.
vi.mock("node:crypto", { spy: true });

import {
  browserDigest,
  burnPasswordCheck,
  hashBrowserDigestForTests,
  hashPassword,
  isLegacyPasswordHash,
  KEY_LENGTH,
  SALT_BYTES,
  SCRYPT_PARAMS,
  storedScheme,
  verifyPassword,
} from "./password";

const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");

/** Cheap parameters for the tests that do not measure the cost. */
const FAST = { N: 1024, r: 8, p: 1 };

const scryptCalls = () =>
  vi
    .mocked(scrypt)
    .mock.calls.map(
      ([password, salt, keyLength, options]): [BinaryLike, BinaryLike, number, ScryptOptions] => [
        password,
        salt,
        keyLength,
        options,
      ]
    );

describe("browserDigest", () => {
  it("is the SHA-256 hex digest of the UTF-8 password, as the browsers computed it", () => {
    expect(browserDigest("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    expect(browserDigest("é")).toBe(digest("é"));
  });
});

describe("hashPassword", () => {
  it("encodes the current scheme, the parameters, a salt and a hash", async () => {
    const stored = await hashPassword("secret");

    expect(stored).toMatch(
      /^scrypt-typed\$N=16384,r=8,p=5\$[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{86}==$/
    );
    expect(storedScheme(stored)).toBe("typed");
  });

  it("hashes the password itself, not its digest", async () => {
    vi.mocked(scrypt).mockClear();

    await hashPassword("typed password", FAST);

    expect(scryptCalls()[0][0]).toBe("typed password");
  });

  it("uses a new salt every time", async () => {
    const [first, second] = await Promise.all([
      hashPassword("secret", FAST),
      hashPassword("secret", FAST),
    ]);

    expect(first).not.toBe(second);
  });

  it("does not contain the password", async () => {
    const password = "Correct-Horse-Battery-9!";

    expect(await hashPassword(password, FAST)).not.toContain(password);
  });
});

describe("verifyPassword: the current scheme", () => {
  it("accepts the right typed password", async () => {
    const stored = await hashPassword("secret");

    expect(await verifyPassword("secret", stored)).toEqual({
      valid: true,
      needsRehash: false,
    });
  });

  it("rejects a wrong password", async () => {
    const stored = await hashPassword("secret", FAST);

    expect(await verifyPassword("Secret", stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("asks for a re-hash when the parameters are older", async () => {
    const stored = await hashPassword("secret", FAST);

    expect(await verifyPassword("secret", stored)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it("rejects the digest of the right password (what a stale tab sends)", async () => {
    const stored = await hashPassword("secret", FAST);

    expect(await verifyPassword(digest("secret"), stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });
});

describe("verifyPassword: scrypt of the browser digest (previous scheme)", () => {
  it("accepts the typed password and asks for a re-hash", async () => {
    const stored = await hashBrowserDigestForTests("secret", FAST);
    expect(stored).toMatch(/^scrypt\$N=1024,r=8,p=1\$/);
    expect(storedScheme(stored)).toBe("digest-scrypt");

    expect(await verifyPassword("secret", stored)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it("asks for a re-hash even with the current parameters", async () => {
    const stored = await hashBrowserDigestForTests("secret");

    expect(await verifyPassword("secret", stored)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it("rejects a wrong password and asks for nothing", async () => {
    const stored = await hashBrowserDigestForTests("secret", FAST);

    expect(await verifyPassword("other", stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("rejects the digest itself (a stale tab): it is digested again", async () => {
    const stored = await hashBrowserDigestForTests("secret", FAST);

    expect(await verifyPassword(digest("secret"), stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("runs scrypt on the digest of the typed password", async () => {
    const stored = await hashBrowserDigestForTests("secret", FAST);
    vi.mocked(scrypt).mockClear();

    await verifyPassword("secret", stored);

    expect(scryptCalls()).toHaveLength(1);
    expect(scryptCalls()[0][0]).toBe(digest("secret"));
  });
});

describe("verifyPassword: the bare digest (before scrypt)", () => {
  it("accepts the typed password and asks for a re-hash", async () => {
    expect(await verifyPassword("secret", digest("secret"))).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it("accepts an upper-case stored digest", async () => {
    expect(
      (await verifyPassword("secret", digest("secret").toUpperCase())).valid
    ).toBe(true);
  });

  it("rejects a wrong password", async () => {
    expect(await verifyPassword("other", digest("secret"))).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("rejects the digest itself (a stale tab)", async () => {
    const legacy = digest("secret");

    expect(await verifyPassword(legacy, legacy)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("costs one scrypt with the current parameters, like the other schemes", async () => {
    await burnPasswordCheck("warm-up");
    vi.mocked(scrypt).mockClear();

    await verifyPassword("secret", digest("secret"));

    expect(scryptCalls()).toHaveLength(1);
    expect(scryptCalls()[0][3]).toMatchObject(SCRYPT_PARAMS);
  });
});

describe("verifyPassword: invalid stored values", () => {
  it.each([
    ["an empty value", ""],
    ["an unknown scheme", "bcrypt$2b$10$abc"],
    ["N that is not a power of two", "scrypt$N=1000,r=8,p=1$c2FsdA==$aGFzaA=="],
    ["N beyond the bound", `scrypt$N=${2 ** 21},r=8,p=1$c2FsdA==$aGFzaA==`],
    ["p beyond the bound", "scrypt-typed$N=1024,r=8,p=99$c2FsdA==$aGFzaA=="],
    ["a missing hash", "scrypt-typed$N=1024,r=8,p=1$c2FsdA==$"],
    ["a scheme marker alone", "scrypt-typed$"],
  ])("rejects a stored value with %s", async (_case, stored) => {
    expect(await verifyPassword("secret", stored)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });
});

describe("storedScheme and isLegacyPasswordHash", () => {
  it("recognises a bare SHA-256 hex digest", () => {
    expect(isLegacyPasswordHash(digest("x"))).toBe(true);
    expect(storedScheme(digest("x"))).toBe("digest");
  });

  it("does not take a scrypt hash for a legacy one", async () => {
    expect(isLegacyPasswordHash(await hashPassword("x", FAST))).toBe(false);
  });

  it("answers unknown for anything else", () => {
    expect(storedScheme("plain text")).toBe("unknown");
  });
});

describe("burnPasswordCheck", () => {
  beforeAll(() => burnPasswordCheck("warm-up"));

  it("runs exactly one scrypt computation with the current parameters", async () => {
    vi.mocked(scrypt).mockClear();

    await burnPasswordCheck("anything");

    expect(scrypt).toHaveBeenCalledOnce();
    const [password, salt, keyLength, options] = scryptCalls()[0];
    expect(password).toBe("anything");
    expect(salt).toHaveLength(SALT_BYTES);
    expect(keyLength).toBe(KEY_LENGTH);
    expect(options).toMatchObject(SCRYPT_PARAMS);
  });

  it.each([
    ["the current scheme", (p: string) => hashPassword(p)],
    ["scrypt of the digest", (p: string) => hashBrowserDigestForTests(p)],
  ])("matches the cost of a real check against %s", async (_case, store) => {
    const stored = await store("x");
    vi.mocked(scrypt).mockClear();
    await verifyPassword("x", stored);
    const real = scryptCalls().map((call) => [call[2], call[3]]);
    vi.mocked(scrypt).mockClear();

    await burnPasswordCheck("y");

    expect(scryptCalls().map((call) => [call[2], call[3]])).toEqual(real);
  });
});
