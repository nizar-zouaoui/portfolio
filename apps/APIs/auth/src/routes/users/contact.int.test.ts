/**
 * GET /users/:id/contact: the notifications API's service route that reads
 * the address and names of the account an email goes to. Only that API's
 * service token may call it, and it answers nothing else of the account.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  createServiceToken,
  SERVICE_ONLY_MESSAGE,
} from "@nizar-repo/route-protection";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import User from "models/users";
import {
  actAs,
  app,
  BASE,
  bearer,
  createUser,
  customRole,
  request,
  tokenFor,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const { GOD, DOCTOR, USER } = DEFAULT_ROLES_NAMES;
const USERS = `${BASE}/users`;

const CONTACTS = {
  accessPrivilege: ACCESS_PRIVILEGE.READ_ALL,
  resource: RESOURCE.USER_CONTACTS,
};

/** The token the notifications API mints for this call. */
const serviceAuth = () => bearer(createServiceToken("notifications", [CONTACTS]));

/** As the notifications service unless `auth` says otherwise (null: no header). */
const contactOf = (userId: unknown, auth: string | null = serviceAuth()) => {
  const call = request(app).get(`${USERS}/${userId}/contact`);
  return auth ? call.set("Authorization", auth) : call;
};

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

describe("who may call it", () => {
  it("lets the notifications API's service token in", async () => {
    const target = await createUser(USER);

    const response = await contactOf(target._id);

    expect(response.status).toBe(200);
  });

  it.each([GOD, DOCTOR, USER])("refuses a %s user token with 403", async (roleName) => {
    const target = await createUser(USER);
    const { auth } = await actAs(roleName);

    const response = await contactOf(target._id, auth);

    expect(response.status).toBe(403);
    expect(response.body).not.toHaveProperty("email");
  });

  it("refuses GOD with the service-only message: its wildcard passes the privilege check, not the service check", async () => {
    const target = await createUser(USER);
    const { auth } = await actAs(GOD);

    const response = await contactOf(target._id, auth);

    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("refuses an account whose custom role holds the privilege", async () => {
    const role = await customRole({ accessResources: [CONTACTS] });
    const holder = await createUser(role.name);
    const target = await createUser(USER);

    const response = await contactOf(
      target._id,
      bearer(await tokenFor(holder._id.toString()))
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it.each(["practices", "medical-histories", "auth", "patients"])(
    "refuses the %s service's token, even with the privilege",
    async (service) => {
      const target = await createUser(USER);

      const response = await contactOf(
        target._id,
        bearer(createServiceToken(service, [CONTACTS]))
      );

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
    }
  );

  it("refuses the notifications service's token without the privilege", async () => {
    const target = await createUser(USER);

    const response = await contactOf(
      target._id,
      bearer(
        createServiceToken("notifications", [
          { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.USERS },
        ])
      )
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });

  it("answers 401 without a token", async () => {
    const response = await contactOf(fakeObjectId(), null);

    expect(response.status).toBe(401);
  });
});

describe("what it answers", () => {
  it("answers the address, the username, the full name and the address state, nothing else", async () => {
    const target = await createUser(DOCTOR, { practiceId: FIRST_PRACTICE_ID });
    await User.updateOne(
      { _id: target._id },
      {
        $set: {
          fullName: "Amira Ben Salah",
          birthDate: "1990-01-01",
          phoneNumber: "+216 20 123 456",
          emailConfirmedAt: new Date(),
          pendingEmail: "new-address@example.test",
        },
      }
    );

    const response = await contactOf(target._id);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      email: target.email,
      username: target.username,
      fullName: "Amira Ben Salah",
      emailConfirmed: true,
      pendingEmail: "new-address@example.test",
    });
  });

  it("leaves the full name and the pending address out when the account has none", async () => {
    const target = await createUser(USER);

    const response = await contactOf(target._id);

    expect(response.body).toEqual({
      email: target.email,
      username: target.username,
      emailConfirmed: false,
    });
  });

  it("answers a GOD account too (account notices go to administrators)", async () => {
    const target = await createUser(GOD);

    const response = await contactOf(target._id);

    expect(response.status).toBe(200);
    expect(response.body.email).toBe(target.email);
  });

  it("answers 404 for an unknown account", async () => {
    const response = await contactOf(fakeObjectId());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("User Not Found!");
  });

  it("answers 422 naming id for a malformed account id", async () => {
    const response = await contactOf("not-an-id");

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});
