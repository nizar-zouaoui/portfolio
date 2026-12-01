import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import express, { ErrorRequestHandler } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  authenticate,
  callerPracticeId,
  createServiceToken,
  EMAIL_NOT_CONFIRMED_MESSAGE,
  hasAccess,
  NO_PRACTICE_MESSAGE,
  protectRoute,
  requireConfirmedEmail,
  requirePractice,
  requireService,
  SERVICE_ONLY_MESSAGE,
  SERVICE_ROLE_NAME,
} from "./index";
import { validateTokenSecure } from "./secureJWT";
import {
  bearer,
  invalidAuthorizationHeaders,
  payloadForRole,
  TEST_PRACTICE_A,
  TEST_PRACTICE_B,
  tokenForRole,
  tokenInPractice,
  useTestJwtSecret,
} from "./testing";

const savedEnv = { ...process.env };
// Also at collection time: test tables below sign tokens.
useTestJwtSecret();
beforeEach(() => {
  useTestJwtSecret();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  process.env = { ...savedEnv };
  vi.restoreAllMocks();
});

const { READ, READ_ALL, WRITE, WRITE_ALL, DELETE, DELETE_ALL } = ACCESS_PRIVILEGE;
const ALL_PRIVILEGES = [READ, READ_ALL, WRITE, WRITE_ALL, DELETE, DELETE_ALL];
const CLINIC = [
  RESOURCE.PATIENTS,
  RESOURCE.ACTS,
  RESOURCE.APPOINTMENTS,
  RESOURCE.MEDICAL_HISTORIES,
];
const ADMIN = [RESOURCE.USERS, RESOURCE.ROLES, RESOURCE.AUTH];

describe("hasAccess", () => {
  it.each(
    [...CLINIC, ...ADMIN].flatMap((resource) =>
      ALL_PRIVILEGES.map((privilege) => [resource, privilege] as const)
    )
  )("gives GOD %s %s", (resource, accessPrivilege) => {
    expect(hasAccess(godRole, { resource, accessPrivilege })).toBe(true);
  });

  it.each(
    CLINIC.flatMap((resource) =>
      [READ, READ_ALL, WRITE, WRITE_ALL, DELETE].map(
        (privilege) => [resource, privilege] as const
      )
    )
  )("gives DOCTOR %s %s", (resource, accessPrivilege) => {
    expect(hasAccess(doctorRole, { resource, accessPrivilege })).toBe(true);
  });

  it.each(CLINIC)("does not give DOCTOR DELETE_ALL on %s", (resource) => {
    expect(hasAccess(doctorRole, { resource, accessPrivilege: DELETE_ALL })).toBe(false);
  });

  it.each(
    ADMIN.flatMap((resource) =>
      ALL_PRIVILEGES.map((privilege) => [resource, privilege] as const)
    )
  )("does not give DOCTOR %s %s", (resource, accessPrivilege) => {
    expect(hasAccess(doctorRole, { resource, accessPrivilege })).toBe(false);
  });

  it.each(
    [...CLINIC, ...ADMIN].flatMap((resource) =>
      ALL_PRIVILEGES.map((privilege) => [resource, privilege] as const)
    )
  )("gives USER nothing: not %s %s", (resource, accessPrivilege) => {
    expect(hasAccess(userRole, { resource, accessPrivilege })).toBe(false);
  });

  it("ignores wildcards on any role but GOD", () => {
    const role = {
      name: "NOT_GOD",
      accessResources: [
        { resource: RESOURCE["*"], accessPrivilege: ACCESS_PRIVILEGE["*"] },
        { resource: RESOURCE.PATIENTS, accessPrivilege: ACCESS_PRIVILEGE["*"] },
        { resource: RESOURCE["*"], accessPrivilege: READ },
      ],
    };

    expect(hasAccess(role, { resource: RESOURCE.PATIENTS, accessPrivilege: READ })).toBe(
      false
    );
  });

  it("keeps privileges literal: READ_ALL does not imply READ", () => {
    const role = {
      name: "READER",
      accessResources: [{ resource: RESOURCE.PATIENTS, accessPrivilege: READ_ALL }],
    };

    expect(hasAccess(role, { resource: RESOURCE.PATIENTS, accessPrivilege: READ })).toBe(
      false
    );
    expect(
      hasAccess(role, { resource: RESOURCE.PATIENTS, accessPrivilege: READ_ALL })
    ).toBe(true);
  });
});

/** A minimal app: the middleware, a 200 handler and a JSON error handler. */
const appWith = (middleware: express.RequestHandler) => {
  const app = express();
  app.get("/", middleware, (_req, res) => {
    res.status(200).json({ token: res.locals.token });
  });
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    res.status(error.status ?? 500).json({ message: error.message });
  };
  app.use(onError);
  return app;
};

describe("protectRoute", () => {
  const route = () => appWith(protectRoute(READ_ALL, RESOURCE.PATIENTS));

  it("passes a role that holds the privilege and exposes the token", async () => {
    const response = await request(route())
      .get("/")
      .set("Authorization", bearer(tokenForRole(doctorRole)));

    expect(response.status).toBe(200);
    expect(response.body.token.role.name).toBe("DOCTOR");
  });

  it("answers 403 to a role without the privilege", async () => {
    const response = await request(route())
      .get("/")
      .set("Authorization", bearer(tokenForRole(userRole)));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });

  it.each(invalidAuthorizationHeaders(payloadForRole(godRole)))(
    "answers 401 to %s",
    async (_case, header) => {
      let call = request(route()).get("/");
      if (header) call = call.set("Authorization", header);

      expect((await call).status).toBe(401);
    }
  );

  it("answers 500 when the server has no JWT secret", async () => {
    const token = tokenForRole(godRole);
    delete process.env.JWT_SECRET_KEY;

    const response = await request(route()).get("/").set("Authorization", bearer(token));

    expect(response.status).toBe(500);
  });
});

describe("authenticate", () => {
  it("passes any valid token, whatever the role", async () => {
    const response = await request(appWith(authenticate()))
      .get("/")
      .set("Authorization", bearer(tokenForRole(userRole)));

    expect(response.status).toBe(200);
  });

  it.each(invalidAuthorizationHeaders(payloadForRole(userRole)))(
    "answers 401 to %s",
    async (_case, header) => {
      let call = request(appWith(authenticate())).get("/");
      if (header) call = call.set("Authorization", header);

      expect((await call).status).toBe(401);
    }
  );
});

describe("createServiceToken", () => {
  const grants = [{ accessPrivilege: WRITE, resource: RESOURCE.MEDICAL_HISTORIES }];

  it("carries only the grants given, under the SERVICE role", () => {
    const payload = validateTokenSecure(bearer(createServiceToken("patients", grants)));

    expect(payload).toMatchObject({
      userId: "service:patients",
      email: "patients@services.internal",
      role: { name: SERVICE_ROLE_NAME, accessResources: grants },
    });
  });

  it("carries no practiceId: it is minted from scratch, not from a caller", () => {
    const payload = validateTokenSecure(bearer(createServiceToken("patients", grants)));

    expect(payload).not.toHaveProperty("practiceId");
  });

  it("lives 60 seconds", () => {
    const payload = validateTokenSecure(
      bearer(createServiceToken("patients", grants))
    ) as unknown as { iat: number; exp: number };

    expect(payload.exp - payload.iat).toBe(60);
  });

  it.each(["10", "3600"])(
    "lives 60 seconds whatever ACCESS_TOKEN_LIFETIME_SECONDS says (%s)",
    (lifetime) => {
      process.env.ACCESS_TOKEN_LIFETIME_SECONDS = lifetime;
      const payload = validateTokenSecure(
        bearer(createServiceToken("patients", grants))
      ) as unknown as { iat: number; exp: number; sid?: string };

      expect(payload.exp - payload.iat).toBe(60);
      expect(payload).not.toHaveProperty("sid");
    }
  );

  it("works in production (unlike the old createFakeToken)", () => {
    process.env.NODE_ENV = "production";

    expect(() => createServiceToken("patients", grants)).not.toThrow();
  });

  it("is refused after 60 seconds", () => {
    vi.useFakeTimers();
    try {
      const token = createServiceToken("patients", grants);
      vi.advanceTimersByTime(61_000);

      expect(() => validateTokenSecure(bearer(token))).toThrow("Token has expired");
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes protectRoute only for what it grants", async () => {
    const token = bearer(createServiceToken("patients", grants));
    const allowed = appWith(protectRoute(WRITE, RESOURCE.MEDICAL_HISTORIES));
    const refused = appWith(protectRoute(READ_ALL, RESOURCE.PATIENTS));

    expect((await request(allowed).get("/").set("Authorization", token)).status).toBe(200);
    expect((await request(refused).get("/").set("Authorization", token)).status).toBe(403);
  });

  it("carries the practice it is minted for", () => {
    const payload = validateTokenSecure(
      bearer(createServiceToken("patients", grants, { practiceId: TEST_PRACTICE_B }))
    );

    expect(payload.practiceId).toBe(TEST_PRACTICE_B);
    expect(payload.userId).toBe("service:patients");
  });

  it("keeps its 60-second life and its grants when it carries a practice", () => {
    const payload = validateTokenSecure(
      bearer(createServiceToken("patients", grants, { practiceId: TEST_PRACTICE_A }))
    ) as unknown as { iat: number; exp: number; role: { accessResources: unknown } };

    expect(payload.exp - payload.iat).toBe(60);
    expect(payload.role.accessResources).toEqual(grants);
  });

  it.each(["", 42, null])("refuses the practiceId %j", (practiceId) => {
    expect(() =>
      createServiceToken("patients", grants, { practiceId: practiceId as never })
    ).toThrow("Invalid practiceId");
  });

  it("rejects a service name that is not a slug", () => {
    expect(() => createServiceToken("Bad Name", grants)).toThrow("Invalid service name");
  });
});

describe("requirePractice", () => {
  /** protectRoute, requirePractice, then a handler answering the practice. */
  const scoped = () => {
    const app = express();
    app.get(
      "/",
      protectRoute(READ_ALL, RESOURCE.PATIENTS),
      requirePractice(),
      (_req, res) => {
        res.status(200).json({ practiceId: callerPracticeId(res) });
      }
    );
    const onError: ErrorRequestHandler = (error, _req, res, _next) => {
      res.status(error.status ?? 500).json({ message: error.message });
    };
    app.use(onError);
    return app;
  };

  it("passes a token with a practice and exposes it", async () => {
    const response = await request(scoped())
      .get("/")
      .set("Authorization", bearer(tokenInPractice(doctorRole, TEST_PRACTICE_B)));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ practiceId: TEST_PRACTICE_B });
  });

  it.each([
    ["DOCTOR", doctorRole],
    ["GOD", godRole],
  ] as const)("answers 403 No practice to a %s token without one", async (_name, role) => {
    const response = await request(scoped())
      .get("/")
      .set("Authorization", bearer(tokenInPractice(role, null)));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(NO_PRACTICE_MESSAGE);
  });

  it("answers the privilege 403 first, before looking at the practice", async () => {
    const response = await request(scoped())
      .get("/")
      .set("Authorization", bearer(tokenInPractice(userRole, null)));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });

  it("ignores a practiceId in the query, the body or a header", async () => {
    const response = await request(scoped())
      .get(`/?practiceId=${TEST_PRACTICE_B}`)
      .set("practiceId", TEST_PRACTICE_B)
      .set("Authorization", bearer(tokenInPractice(doctorRole, TEST_PRACTICE_A)))
      .send({ practiceId: TEST_PRACTICE_B });

    expect(response.body).toEqual({ practiceId: TEST_PRACTICE_A });
  });

  it("answers 401 when no token was verified before it", async () => {
    const app = express();
    app.get("/", requirePractice(), (_req, res) => {
      res.status(200).end();
    });
    const onError: ErrorRequestHandler = (error, _req, res, _next) => {
      res.status(error.status ?? 500).json({ message: error.message });
    };
    app.use(onError);

    expect((await request(app).get("/")).status).toBe(401);
  });

  it("is passed by a service token minted for a practice", async () => {
    const app = express();
    app.get(
      "/",
      protectRoute(WRITE, RESOURCE.MEDICAL_HISTORIES),
      requirePractice(),
      (_req, res) => {
        res.status(200).json({ practiceId: callerPracticeId(res) });
      }
    );
    const grants = [{ accessPrivilege: WRITE, resource: RESOURCE.MEDICAL_HISTORIES }];

    const withPractice = await request(app)
      .get("/")
      .set(
        "Authorization",
        bearer(createServiceToken("patients", grants, { practiceId: TEST_PRACTICE_A }))
      );
    const without = await request(app)
      .get("/")
      .set("Authorization", bearer(createServiceToken("patients", grants)));

    expect(withPractice.body).toEqual({ practiceId: TEST_PRACTICE_A });
    expect(without.status).toBe(403);
  });
});

describe("requireService", () => {
  const MEMBERSHIPS = {
    accessPrivilege: WRITE_ALL,
    resource: RESOURCE.PRACTICE_MEMBERSHIPS,
  };
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    res.status(error.status ?? 500).json({ message: error.message });
  };
  /** protectRoute(WRITE_ALL, PRACTICE_MEMBERSHIPS), requireService("practices"), then 200. */
  const serviceOnly = () => {
    const app = express();
    app.post(
      "/",
      protectRoute(WRITE_ALL, RESOURCE.PRACTICE_MEMBERSHIPS),
      requireService("practices"),
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );
    app.use(onError);
    return app;
  };
  const call = (token: string) =>
    request(serviceOnly()).post("/").set("Authorization", bearer(token));

  it("lets the named service's token through", async () => {
    const response = await call(createServiceToken("practices", [MEMBERSHIPS]));

    expect(response.status).toBe(200);
  });

  it("refuses GOD, whose wildcard passes protectRoute", async () => {
    const response = await call(tokenForRole(godRole));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("refuses an account whose role holds the privilege, even a role named SERVICE", async () => {
    for (const name of ["custom-admin", SERVICE_ROLE_NAME]) {
      const response = await call(tokenForRole({ name, accessResources: [MEMBERSHIPS] }));

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
    }
  });

  it("refuses the service token of another service holding the privilege", async () => {
    const response = await call(createServiceToken("patients", [MEMBERSHIPS]));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("leaves the privilege check to protectRoute (403 without the privilege)", async () => {
    const response = await call(
      createServiceToken("practices", [
        { accessPrivilege: WRITE, resource: RESOURCE.MEDICAL_HISTORIES },
      ])
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });

  it("lets each of several named services through, and no other", async () => {
    const app = express();
    app.post(
      "/",
      protectRoute(WRITE_ALL, RESOURCE.PRACTICE_MEMBERSHIPS),
      requireService("auth", "practices"),
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );
    app.use(onError);
    const as = (name: string) =>
      request(app)
        .post("/")
        .set("Authorization", bearer(createServiceToken(name, [MEMBERSHIPS])));

    expect((await as("auth")).status).toBe(200);
    expect((await as("practices")).status).toBe(200);
    const other = await as("patients");
    expect(other.status).toBe(403);
    expect(other.body.message).toBe(SERVICE_ONLY_MESSAGE);
    const god = await request(app).post("/").set("Authorization", bearer(tokenForRole(godRole)));
    expect(god.status).toBe(403);
    expect(god.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("answers 401 when no token was verified before it", async () => {
    const app = express();
    app.post("/", requireService("practices"), (_req, res) => {
      res.status(200).end();
    });
    app.use(onError);

    const response = await request(app).post("/");

    expect(response.status).toBe(401);
  });
});

describe("callerPracticeId", () => {
  it("throws 403 No practice when requirePractice did not run", () => {
    const res = { locals: {} } as unknown as express.Response;

    expect(() => callerPracticeId(res)).toThrow(NO_PRACTICE_MESSAGE);
  });

  it("answers the stored practice", () => {
    const res = { locals: { practiceId: TEST_PRACTICE_A } } as unknown as express.Response;

    expect(callerPracticeId(res)).toBe(TEST_PRACTICE_A);
  });
});

describe("tokenInPractice (test helper)", () => {
  it("signs in TEST_PRACTICE_A by default and in no practice with null", () => {
    expect(validateTokenSecure(bearer(tokenInPractice(doctorRole))).practiceId).toBe(
      TEST_PRACTICE_A
    );
    expect(validateTokenSecure(bearer(tokenInPractice(doctorRole, null)))).not.toHaveProperty(
      "practiceId"
    );
  });
});

describe("requireConfirmedEmail", () => {
  /** authenticate, requireConfirmedEmail, then a handler answering 200. */
  const gated = () => {
    const app = express();
    app.post("/", authenticate(), requireConfirmedEmail(), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.post("/unwired", requireConfirmedEmail(), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    const onError: ErrorRequestHandler = (error, _req, res, _next) => {
      res.status(error.status ?? 500).json({ message: error.message });
    };
    app.use(onError);
    return app;
  };

  it("passes a token whose emailConfirmed claim is true", async () => {
    const response = await request(gated())
      .post("/")
      .set("Authorization", bearer(tokenForRole(userRole, { emailConfirmed: true })));

    expect(response.status).toBe(200);
  });

  it.each([
    ["false", { emailConfirmed: false }],
    ["absent (a token from before email confirmation)", {}],
    ["a truthy non-boolean", { emailConfirmed: "true" as unknown as boolean }],
  ])("answers 403 with the fixed message when the claim is %s", async (_name, overrides) => {
    const response = await request(gated())
      .post("/")
      .set("Authorization", bearer(tokenForRole(userRole, overrides)));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(EMAIL_NOT_CONFIRMED_MESSAGE);
  });

  it("refuses GOD without the claim too: no role is an exception", async () => {
    const response = await request(gated())
      .post("/")
      .set("Authorization", bearer(tokenForRole(godRole)));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(EMAIL_NOT_CONFIRMED_MESSAGE);
  });

  it("refuses a service token (it has no address)", async () => {
    const response = await request(gated())
      .post("/")
      .set("Authorization", bearer(createServiceToken("practices", [])));

    expect(response.status).toBe(403);
  });

  it("answers 401 when no token was verified before it (a wiring mistake, never a pass)", async () => {
    const response = await request(gated())
      .post("/unwired")
      .set("Authorization", bearer(tokenForRole(userRole, { emailConfirmed: true })));

    expect(response.status).toBe(401);
  });
});
