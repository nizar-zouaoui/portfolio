import express from "express";
import { body } from "express-validator";
import createHttpError from "http-errors";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import CustomRouter, {
  errorHandler,
  notFoundHandler,
  pick,
  validateRequest,
} from "./index";

/** An app with one CustomRouter whose routes throw what each test needs. */
const appWith = (
  register: (router: express.Router) => void,
  onServerError = vi.fn()
) => {
  const router = CustomRouter({ onServerError })();
  register(router);
  const app = express();
  app.use(express.json());
  app.use(router);
  app.use(notFoundHandler);
  app.use(errorHandler({ onServerError }));
  return { app, onServerError };
};

const jsonError = (message: string) => ({
  message,
  timestamp: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
});

describe("CustomRouter", () => {
  it("passes a successful handler through", async () => {
    const { app } = appWith((router) =>
      router.get("/", (_req, res) => {
        res.status(200).json({ ok: true });
      })
    );

    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it.each([400, 401, 403, 404, 409, 422])(
    "answers an http error %i as JSON with its status and message",
    async (status) => {
      const { app } = appWith((router) =>
        router.get("/", async () => {
          throw createHttpError(status, "Nope");
        })
      );

      const response = await request(app).get("/");

      expect(response.status).toBe(status);
      expect(response.body).toEqual(jsonError("Nope"));
    }
  );

  it("includes validation fields in a 4xx", async () => {
    const fields = [{ type: "field", path: "email", msg: "Invalid", location: "body" }];
    const { app } = appWith((router) =>
      router.post("/", () => {
        throw createHttpError(422, { fields });
      })
    );

    const response = await request(app).post("/");

    expect(response.body).toEqual({ ...jsonError("Unprocessable Entity"), fields });
  });

  it("answers an unexpected error as a 500 without its message or stack", async () => {
    const { app, onServerError } = appWith((router) =>
      router.get("/", async () => {
        throw new Error("connect ECONNREFUSED 10.0.0.1:27017 at /srv/app/db.ts");
      })
    );

    const response = await request(app).get("/");

    expect(response.status).toBe(500);
    expect(response.body).toEqual(jsonError("Internal Server Error"));
    expect(onServerError).toHaveBeenCalledOnce();
  });

  it("hides the message of a deliberate 500 too", async () => {
    const { app } = appWith((router) =>
      router.get("/", () => {
        throw createHttpError(500, "Default role USER is missing");
      })
    );

    const response = await request(app).get("/");

    expect(response.body.message).toBe("Internal Server Error");
  });

  it("keeps the message of a deliberate 502", async () => {
    const { app } = appWith((router) =>
      router.get("/", () => {
        throw createHttpError(502, "Upstream unavailable");
      })
    );

    const response = await request(app).get("/");

    expect(response.status).toBe(502);
    expect(response.body.message).toBe("Upstream unavailable");
  });

  it("does not report client errors to onServerError", async () => {
    const { app, onServerError } = appWith((router) =>
      router.get("/", () => {
        throw createHttpError(404, "Missing");
      })
    );

    await request(app).get("/");

    expect(onServerError).not.toHaveBeenCalled();
  });

  it("wraps every method", async () => {
    const { app } = appWith((router) => {
      for (const method of ["get", "post", "put", "patch", "delete"] as const) {
        router[method]("/", () => {
          throw createHttpError(418, method);
        });
      }
    });

    for (const method of ["get", "post", "put", "patch", "delete"] as const) {
      const response = await request(app)[method]("/");
      expect(response.status).toBe(418);
      expect(response.body.message).toBe(method);
    }
  });

  it("answers a Mongoose ValidationError as 422 and a CastError as 400", async () => {
    const validation = Object.assign(new Error("Patients validation failed: birthDate"), {
      name: "ValidationError",
    });
    const cast = Object.assign(new Error('Cast to ObjectId failed for value "x"'), {
      name: "CastError",
    });
    const { app } = appWith((router) => {
      router.get("/validation", () => {
        throw validation;
      });
      router.get("/cast", () => {
        throw cast;
      });
    });

    const validationResponse = await request(app).get("/validation");
    const castResponse = await request(app).get("/cast");

    expect(validationResponse.status).toBe(422);
    expect(validationResponse.body.message).toBe("Unprocessable Entity");
    expect(castResponse.status).toBe(400);
    expect(castResponse.body.message).toBe("Invalid value");
  });
});

describe("errorHandler and notFoundHandler", () => {
  it("answers 404 JSON for a path no route matches", async () => {
    const { app } = appWith(() => undefined);

    const response = await request(app).get("/nowhere");

    expect(response.status).toBe(404);
    expect(response.body).toEqual(jsonError("Route not found"));
  });

  it("answers 400 JSON for a malformed JSON body", async () => {
    const { app } = appWith((router) => router.post("/", (_req, res) => res.json({})));

    const response = await request(app)
      .post("/")
      .set("Content-Type", "application/json")
      .send('{"a":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual(jsonError("Malformed JSON body"));
  });

  it("answers errors passed to next() by plain middleware as JSON", async () => {
    const { app } = appWith((router) =>
      router.use((_req, _res, next) => next(createHttpError(401, "No token")))
    );

    const response = await request(app).get("/");

    expect(response.status).toBe(401);
    expect(response.body).toEqual(jsonError("No token"));
  });

  it("answers a thrown non-error value as a 500", async () => {
    const { app } = appWith((router) =>
      router.use((_req, _res, next) => next("a string"))
    );

    const response = await request(app).get("/");

    expect(response.status).toBe(500);
  });
});

describe("validateRequest", () => {
  const { app } = appWith((router) =>
    router.post(
      "/",
      body("email", "Invalid email").isEmail(),
      body("password", "Invalid password").isLength({ min: 8 }),
      validateRequest,
      (_req, res) => {
        res.status(201).json({ ok: true });
      }
    )
  );

  it("passes a valid body", async () => {
    const response = await request(app)
      .post("/")
      .send({ email: "a@b.co", password: "long-enough" });

    expect(response.status).toBe(201);
  });

  it("answers 422 naming each failing field", async () => {
    const response = await request(app)
      .post("/")
      .send({ email: "nope", password: "short" });

    expect(response.status).toBe(422);
    expect(response.body.fields.map((field: { path: string }) => field.path)).toEqual([
      "email",
      "password",
    ]);
  });

  it("echoes the value of an ordinary field but never of a password", async () => {
    const response = await request(app)
      .post("/")
      .send({ email: "nope", password: "short" });

    const [email, password] = response.body.fields;
    expect(email.value).toBe("nope");
    expect(password).not.toHaveProperty("value");
    expect(JSON.stringify(response.body)).not.toContain("short");
  });

  it("never echoes a refresh token either", async () => {
    const { app: refreshApp } = appWith((router) =>
      router.post(
        "/",
        body("refreshToken", "Invalid refresh token").isLength({ min: 100 }),
        validateRequest,
        (_req, res) => {
          res.status(204).end();
        }
      )
    );

    const response = await request(refreshApp)
      .post("/")
      .send({ refreshToken: "session.secret-value" });

    expect(response.status).toBe(422);
    expect(response.body.fields[0]).not.toHaveProperty("value");
    expect(JSON.stringify(response.body)).not.toContain("secret-value");
  });

  it.each(["currentPassword", "token"])("never echoes a %s either", async (field) => {
    const { app: fieldApp } = appWith((router) =>
      router.post("/", body(field, "Invalid").isLength({ min: 100 }), validateRequest, (_req, res) => {
        res.status(204).end();
      })
    );

    const response = await request(fieldApp)
      .post("/")
      .send({ [field]: "secret-value" });

    expect(response.status).toBe(422);
    expect(response.body.fields[0]).not.toHaveProperty("value");
    expect(JSON.stringify(response.body)).not.toContain("secret-value");
  });
});

describe("pick", () => {
  it("copies only the listed keys that are present", () => {
    const source = { a: 1, b: undefined, c: 3, roleId: "x" } as Record<string, unknown>;

    expect(pick(source, ["a", "b", "missing"])).toEqual({ a: 1 });
  });

  it("ignores inherited properties", () => {
    const source = Object.create({ inherited: true });

    expect(pick(source, ["inherited"])).toEqual({});
  });
});
