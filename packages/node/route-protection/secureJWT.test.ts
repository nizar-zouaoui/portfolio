import { sign } from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  accessTokenLifetimeSeconds,
  createAccessToken,
  createSecureToken,
  DEFAULT_ACCESS_TOKEN_LIFETIME_SECONDS,
  isTokenPayload,
  validateAuthHeader,
  validateJWTConfig,
  validateTokenSecure,
} from "./secureJWT";
import {
  bearer,
  expiredToken,
  payloadForRole,
  TEST_JWT_SECRET,
  tokenWithWrongSignature,
  useTestJwtSecret,
} from "./testing";

const savedEnv = { ...process.env };
beforeEach(() => useTestJwtSecret());
afterEach(() => {
  process.env = { ...savedEnv };
});

const payload = payloadForRole({ name: "DOCTOR", accessResources: [] });

const statusOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return {
      status: (error as { status?: number }).status,
      message: (error as Error).message,
    };
  }
  return undefined;
};

describe("validateJWTConfig", () => {
  it("answers 500 when JWT_SECRET_KEY is missing", () => {
    delete process.env.JWT_SECRET_KEY;

    expect(statusOf(validateJWTConfig)).toEqual({
      status: 500,
      message: "JWT configuration is missing",
    });
  });

  it("answers 500 when the secret is shorter than 32 characters", () => {
    process.env.JWT_SECRET_KEY = "x".repeat(31);

    expect(statusOf(validateJWTConfig)?.status).toBe(500);
  });

  it("uses the default lifetime (15 minutes), issuer and audience", () => {
    expect(validateJWTConfig()).toEqual({
      secret: TEST_JWT_SECRET,
      expiresIn: 15 * 60,
      issuer: "medical-app",
      audience: "medical-app-users",
    });
  });

  it("reads the lifetime, issuer and audience from the environment", () => {
    process.env.ACCESS_TOKEN_LIFETIME_SECONDS = "60";
    process.env.JWT_ISSUER = "issuer";
    process.env.JWT_AUDIENCE = "audience";

    expect(validateJWTConfig()).toMatchObject({
      expiresIn: 60,
      issuer: "issuer",
      audience: "audience",
    });
  });

  it("no longer reads JWT_EXPIRES_IN (the old 24-hour setting)", () => {
    process.env.JWT_EXPIRES_IN = "24h";

    expect(validateJWTConfig().expiresIn).toBe(15 * 60);
  });
});

describe("accessTokenLifetimeSeconds", () => {
  it("is 15 minutes by default", () => {
    expect(accessTokenLifetimeSeconds({})).toBe(900);
    expect(DEFAULT_ACCESS_TOKEN_LIFETIME_SECONDS).toBe(900);
  });

  it.each([
    ["10", 10],
    [" 60 ", 60],
    ["3600", 3600],
  ])("accepts %j", (raw, seconds) => {
    expect(accessTokenLifetimeSeconds({ ACCESS_TOKEN_LIFETIME_SECONDS: raw })).toBe(seconds);
  });

  it.each(["9", "0", "-60", "3601", "86400", "15m", "1.5", "abc", "1e3"])(
    "falls back to 15 minutes for %j, with a warning",
    (raw) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(accessTokenLifetimeSeconds({ ACCESS_TOKEN_LIFETIME_SECONDS: raw })).toBe(900);
      warn.mockRestore();
    }
  );
});

describe("createAccessToken", () => {
  it("signs a token that lives ACCESS_TOKEN_LIFETIME_SECONDS and reports its expiry", () => {
    process.env.ACCESS_TOKEN_LIFETIME_SECONDS = "120";
    const before = Math.floor(Date.now() / 1000);

    const { token, expiresAt } = createAccessToken({ ...payload, sid: "session-1" });

    const decoded = validateTokenSecure(bearer(token)) as unknown as {
      iat: number;
      exp: number;
      sid: string;
    };
    expect(decoded.exp - decoded.iat).toBe(120);
    expect(decoded.sid).toBe("session-1");
    expect(expiresAt.getTime()).toBe(decoded.exp * 1000);
    expect(decoded.exp).toBeGreaterThanOrEqual(before + 120);
  });

  it("lives 15 minutes by default", () => {
    const { token } = createAccessToken(payload);
    const decoded = validateTokenSecure(bearer(token)) as unknown as {
      iat: number;
      exp: number;
    };
    expect(decoded.exp - decoded.iat).toBe(15 * 60);
  });
});

describe("validateAuthHeader", () => {
  it("returns the token of a Bearer header", () => {
    expect(validateAuthHeader("Bearer a.b.c")).toBe("a.b.c");
  });

  it.each([
    ["a missing header", undefined, "Authorization header is required"],
    ["an empty header", "", "Authorization header is required"],
  ])("answers 401 for %s", (_case, header, message) => {
    expect(statusOf(() => validateAuthHeader(header))).toEqual({
      status: 401,
      message,
    });
  });

  it.each([
    ["no scheme", "a.b.c"],
    ["another scheme", "Basic a.b.c"],
    ["a lowercase scheme", "bearer a.b.c"],
    ["two parts", "Bearer a.b"],
    ["spaces in the token", "Bearer a.b .c"],
  ])("answers 401 for a header with %s", (_case, header) => {
    expect(statusOf(() => validateAuthHeader(header))?.status).toBe(401);
  });
});

describe("createSecureToken and validateTokenSecure", () => {
  it("round-trips the payload with issuer, audience and expiry", () => {
    const decoded = validateTokenSecure(bearer(createSecureToken(payload)));

    expect(decoded).toMatchObject({
      ...payload,
      iss: "medical-app",
      aud: "medical-app-users",
    });
    const { iat, exp } = decoded as unknown as { iat: number; exp: number };
    expect(exp - iat).toBe(15 * 60);
  });

  it("signs with HS256", () => {
    const token = createSecureToken(payload);
    const header = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString());

    expect(header).toEqual({ alg: "HS256", typ: "JWT" });
  });

  it("honours an explicit lifetime", () => {
    const decoded = validateTokenSecure(
      bearer(createSecureToken(payload, { expiresIn: "60s" }))
    ) as unknown as { iat: number; exp: number };

    expect(decoded.exp - decoded.iat).toBe(60);
  });

  it("answers 401 Token has expired for an expired token", () => {
    expect(statusOf(() => validateTokenSecure(bearer(expiredToken(payload))))).toEqual({
      status: 401,
      message: "Token has expired",
    });
  });

  it("answers 401 Invalid token for a wrong signature", () => {
    expect(
      statusOf(() => validateTokenSecure(bearer(tokenWithWrongSignature(payload))))
    ).toEqual({ status: 401, message: "Invalid token" });
  });

  it("answers 401 for a tampered payload", () => {
    const [head, , signature] = createSecureToken(payload).split(".");
    const forged = Buffer.from(
      JSON.stringify({ ...payload, role: { name: "GOD", accessResources: [] } })
    ).toString("base64url");

    expect(
      statusOf(() => validateTokenSecure(bearer(`${head}.${forged}.${signature}`)))
        ?.status
    ).toBe(401);
  });

  it("answers 401 for another issuer", () => {
    const token = createSecureToken(payload);
    process.env.JWT_ISSUER = "someone-else";

    expect(statusOf(() => validateTokenSecure(bearer(token)))?.status).toBe(401);
  });

  it("answers 401 for another audience", () => {
    const token = createSecureToken(payload);
    process.env.JWT_AUDIENCE = "someone-else";

    expect(statusOf(() => validateTokenSecure(bearer(token)))?.status).toBe(401);
  });

  it("answers 401 for an unsigned (alg none) token", () => {
    const token = sign(payload, "", {
      algorithm: "none",
      issuer: "medical-app",
      audience: "medical-app-users",
    });

    expect(statusOf(() => validateTokenSecure(`Bearer ${token}x`))?.status).toBe(401);
  });

  it.each([
    ["without userId", { email: "a@b.co", role: { name: "X", accessResources: [] } }],
    ["without email", { userId: "u", role: { name: "X", accessResources: [] } }],
    ["without role", { userId: "u", email: "a@b.co" }],
    ["with a role lacking accessResources", { userId: "u", email: "a@b.co", role: { name: "X" } }],
  ])("answers 401 Invalid token payload for a token %s", (_case, claims) => {
    const token = sign(claims, TEST_JWT_SECRET, {
      algorithm: "HS256",
      issuer: "medical-app",
      audience: "medical-app-users",
      expiresIn: 60,
    });

    expect(statusOf(() => validateTokenSecure(bearer(token)))).toEqual({
      status: 401,
      message: "Invalid token payload",
    });
  });
});

describe("isTokenPayload", () => {
  it("accepts the payload shape the APIs issue", () => {
    expect(
      isTokenPayload({
        exp: 2_000_000_000,
        userId: "u",
        email: "a@b.co",
        role: { name: "USER", accessResources: [] },
      })
    ).toBe(true);
  });

  it.each([null, "token", 42, { userId: "", email: "a", role: {} }])(
    "rejects %j",
    (value) => {
      expect(isTokenPayload(value)).toBe(false);
    }
  );

  it("accepts a payload with a practiceId", () => {
    expect(
      isTokenPayload({
        exp: 2_000_000_000,
        userId: "u",
        email: "a@b.co",
        role: { name: "DOCTOR", accessResources: [] },
        practiceId: "0123456789abcdef01234567",
      })
    ).toBe(true);
  });

  it.each([42, "", null, { id: "x" }])(
    "rejects a payload whose practiceId is %j",
    (practiceId) => {
      expect(
        isTokenPayload({
        exp: 2_000_000_000,
          userId: "u",
          email: "a@b.co",
          role: { name: "DOCTOR", accessResources: [] },
          practiceId,
        })
      ).toBe(false);
    }
  );
});

describe("sid in tokens", () => {
  it("is accepted as a non-empty string and survives signing", () => {
    const decoded = validateTokenSecure(
      bearer(createSecureToken({ ...payload, sid: "0123456789abcdef01234567" }))
    );
    expect(decoded.sid).toBe("0123456789abcdef01234567");
  });

  it("is optional (service tokens and older tokens have none)", () => {
    expect(isTokenPayload({ exp: 2_000_000_000, ...payload })).toBe(true);
  });

  it.each([42, "", null, { id: "x" }])("rejects a payload whose sid is %j", (sid) => {
    expect(isTokenPayload({ exp: 2_000_000_000, ...payload, sid })).toBe(false);
  });
});

describe("practiceId in tokens", () => {
  it("survives signing and validation", () => {
    const withPractice = payloadForRole(
      { name: "DOCTOR", accessResources: [] },
      { practiceId: "0123456789abcdef01234567" }
    );
    const decoded = validateTokenSecure(bearer(createSecureToken(withPractice)));
    expect(decoded.practiceId).toBe("0123456789abcdef01234567");
  });

  it("is absent from a token issued without one", () => {
    const decoded = validateTokenSecure(bearer(createSecureToken(payload)));
    expect(decoded).not.toHaveProperty("practiceId");
  });
});

describe("exp is required (P29 round 2)", () => {
  it.each([
    ["missing", {}],
    ["a string", { exp: "2000000000" }],
    ["null", { exp: null }],
    ["not finite", { exp: Number.POSITIVE_INFINITY }],
  ])("refuses a payload whose exp is %s", (_case, extra) => {
    expect(isTokenPayload({ ...payload, ...extra })).toBe(false);
  });

  it("refuses a correctly signed token that has no exp (401)", () => {
    useTestJwtSecret();
    const token = sign({ ...payload, sid: "0123456789abcdef01234567" }, process.env.JWT_SECRET_KEY!, {
      issuer: "medical-app",
      audience: "medical-app-users",
      algorithm: "HS256",
    });
    expect(() => validateTokenSecure(bearer(token))).toThrow(
      expect.objectContaining({ status: 401, message: "Invalid token payload" })
    );
  });
});
