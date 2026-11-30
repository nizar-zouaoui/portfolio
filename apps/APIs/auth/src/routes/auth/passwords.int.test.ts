/**
 * The password as typed (batch 3a): every stored scheme logs in with the
 * typed password and is moved to the current scheme once; a wrong password
 * never moves anything; an unknown email costs the same work; a browser tab
 * loaded before the change (it sends the SHA-256 digest) fails cleanly; and
 * sign-up stores the current scheme.
 */
import Auth from "models/auth";
import {
  app,
  BASE,
  createAccount,
  request,
  staleTabPassword,
  StoredPasswordScheme,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import {
  burnPasswordCheck,
  hashPassword,
  storedScheme,
  verifyPassword,
} from "helpers/password";

vi.mock("helpers/password", { spy: true });

useTestDatabase();

const LOGIN = `${BASE}/auth/classic/login`;
const SIGN_UP = `${BASE}/auth/classic/sign-up`;

const login = (email: string, password: string) =>
  request(app).post(LOGIN).send({ email, password });

const storedPassword = async (authId: unknown) =>
  (await Auth.findById(authId).lean())!.password;

const CURRENT = /^scrypt-typed\$N=16384,r=8,p=5\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/;

const SCHEMES: StoredPasswordScheme[] = ["typed", "digest-scrypt", "digest"];

describe.each(SCHEMES)("an account stored as %s", (scheme) => {
  it("logs in with the typed password and ends up in the current scheme", async () => {
    const account = await createAccount({ scheme, password: `Typed-${unique()}-1!` });

    const response = await login(account.email, account.password);

    expect(response.status).toBe(200);
    const stored = await storedPassword(account.auth._id);
    expect(stored).toMatch(CURRENT);
    expect(await verifyPassword(account.password, stored)).toEqual({
      valid: true,
      needsRehash: false,
    });
  });

  it("is moved once: a second login leaves the stored value alone", async () => {
    const account = await createAccount({ scheme });
    await login(account.email, account.password);
    const afterFirst = await storedPassword(account.auth._id);
    vi.mocked(hashPassword).mockClear();

    const second = await login(account.email, account.password);

    expect(second.status).toBe(200);
    expect(await storedPassword(account.auth._id)).toBe(afterFirst);
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("is never moved by a wrong password", async () => {
    const account = await createAccount({ scheme });
    const before = await storedPassword(account.auth._id);
    vi.mocked(hashPassword).mockClear();

    const response = await login(account.email, "Not-The-Password-1!");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
    expect(await storedPassword(account.auth._id)).toBe(before);
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("refuses what a stale browser tab sends (the digest) with the usual 401 and moves nothing", async () => {
    const account = await createAccount({ scheme });
    const before = await storedPassword(account.auth._id);

    const response = await login(account.email, staleTabPassword(account.password));

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
    expect(await storedPassword(account.auth._id)).toBe(before);
  });
});

describe("the stale-tab digest", () => {
  it("never becomes a password: after the move it is still refused", async () => {
    const account = await createAccount({ scheme: "digest-scrypt" });
    await login(account.email, account.password);

    const response = await login(account.email, staleTabPassword(account.password));

    expect(response.status).toBe(401);
    expect(storedScheme(await storedPassword(account.auth._id))).toBe("typed");
  });

  it("is refused as a new password at sign-up, with a hint to reload", async () => {
    const id = unique();
    const typed = `Secret-${id}-9!`;

    const response = await request(app)
      .post(SIGN_UP)
      .send({
        email: `stale-${id}@example.test`,
        username: `stale-${id}`,
        password: staleTabPassword(typed),
      });

    expect(response.status).toBe(422);
    expect(response.body.fields).toEqual([
      expect.objectContaining({
        path: "password",
        msg: "This page is out of date. Reload it and try again.",
      }),
    ]);
    expect(JSON.stringify(response.body)).not.toContain(staleTabPassword(typed));
    expect(await Auth.exists({ email: `stale-${id}@example.test` })).toBeNull();
  });
});

describe("unknown emails", () => {
  it("run the throwaway check, which costs what a real check costs", async () => {
    vi.mocked(burnPasswordCheck).mockClear();

    const response = await login(`nobody-${unique()}@example.test`, "Some-Password-1!");

    expect(response.status).toBe(401);
    expect(burnPasswordCheck).toHaveBeenCalledExactlyOnceWith("Some-Password-1!");
  });

  it("answer exactly like a wrong password", async () => {
    const account = await createAccount();

    const wrong = await login(account.email, "Not-The-Password-1!");
    const unknown = await login(`nobody-${unique()}@example.test`, "Not-The-Password-1!");

    expect(unknown.status).toBe(wrong.status);
    expect(unknown.body.message).toBe(wrong.body.message);
  });
});

describe("sign-up", () => {
  it("stores the typed password in the current scheme, and it logs in", async () => {
    const id = unique();
    const body = {
      email: `typed-${id}@example.test`,
      username: `typed-${id}`,
      password: `Typed-Password-${id}`,
    };

    const response = await request(app).post(SIGN_UP).send(body);

    expect(response.status).toBe(201);
    const auth = await Auth.findOne({ email: body.email }).lean();
    expect(auth!.password).toMatch(CURRENT);
    expect((await verifyPassword(body.password, auth!.password)).valid).toBe(true);
    expect((await login(body.email, body.password)).status).toBe(200);
  });

  it.each([
    ["7 characters", "Abc-12!", 422],
    ["8 characters", "Abc-123!", 201],
    ["1024 characters", "x".repeat(1024), 201],
    ["1025 characters", "x".repeat(1025), 422],
  ])("with a password of %s answers %i", async (_case, password, status) => {
    const id = unique();

    const response = await request(app)
      .post(SIGN_UP)
      .send({ email: `len-${id}@example.test`, username: `len-${id}`, password });

    expect(response.status).toBe(status);
    expect(JSON.stringify(response.body)).not.toContain(password);
  });

  it("keeps non-ASCII passwords exactly as typed", async () => {
    const id = unique();
    const password = `Pässwörd-€-${id}`;
    await request(app)
      .post(SIGN_UP)
      .send({ email: `utf-${id}@example.test`, username: `utf-${id}`, password });

    expect((await login(`utf-${id}@example.test`, password)).status).toBe(200);
    expect((await login(`utf-${id}@example.test`, password.normalize("NFD"))).status).toBe(401);
  });
});

describe("login password rules", () => {
  it("still accepts a short password of an older account", async () => {
    const account = await createAccount({ scheme: "digest-scrypt", password: "short" });

    expect((await login(account.email, "short")).status).toBe(200);
  });
});
