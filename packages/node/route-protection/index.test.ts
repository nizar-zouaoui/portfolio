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
  createServiceToken,
  hasAccess,
  protectRoute,
  SERVICE_ROLE_NAME,
} from "./index";
import { validateTokenSecure } from "./secureJWT";
import {
  bearer,
  invalidAuthorizationHeaders,
  payloadForRole,
  tokenForRole,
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

  it("rejects a service name that is not a slug", () => {
    expect(() => createServiceToken("Bad Name", grants)).toThrow("Invalid service name");
  });
});
