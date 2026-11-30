import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Practices from "models/practices";
import {
  app,
  as,
  BASE,
  createPractice,
  customRoleToken,
  fieldPaths,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const PRACTICES = `${BASE}/practices`;
const MINE = `${PRACTICES}/mine`;

const stored = async (id: unknown) => Practices.findById(id).lean();

describe("GET /practices/mine", () => {
  it("answers the practice of the token", async () => {
    const practice = await createPractice({
      address: { city: "Tunis", country: "Tunisia" },
      phoneNumber: "71 000 000",
    });

    const response = await request(app)
      .get(MINE)
      .set("Authorization", as.DOCTOR(practice._id.toString()));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      _id: practice._id.toString(),
      name: practice.name,
      slug: practice.slug,
      address: { city: "Tunis", country: "Tunisia" },
      phoneNumber: "71 000 000",
      status: "ACTIVE",
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("answers an admin's own practice too", async () => {
    const practice = await createPractice();

    const response = await request(app)
      .get(MINE)
      .set("Authorization", as.GOD(practice._id.toString()));

    expect(response.status).toBe(200);
    expect(response.body._id).toBe(practice._id.toString());
  });

  it("shows a suspended practice to its member, with its status", async () => {
    const practice = await createPractice({ status: PRACTICE_STATUS.SUSPENDED });

    const response = await request(app)
      .get(MINE)
      .set("Authorization", as.DOCTOR(practice._id.toString()));

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("SUSPENDED");
  });

  it("answers 404 when the token has no practiceId", async () => {
    await createPractice();

    const response = await request(app).get(MINE).set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Practice not found",
      timestamp: expect.any(String),
    });
  });

  it("answers 404 when the token's practice does not exist", async () => {
    const response = await request(app)
      .get(MINE)
      .set("Authorization", as.DOCTOR(fakeObjectId()));

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Practice not found");
  });

  it("answers 404 when the token's practiceId is not an id", async () => {
    const response = await request(app)
      .get(MINE)
      .set("Authorization", as.DOCTOR("not-an-id"));

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Practice not found");
  });

  it("ignores an id in the query: the practice comes from the token", async () => {
    const mine = await createPractice();
    const other = await createPractice();

    const response = await request(app)
      .get(MINE)
      .query({ id: other._id.toString(), practiceId: other._id.toString() })
      .set("Authorization", as.DOCTOR(mine._id.toString()));

    expect(response.status).toBe(200);
    expect(response.body._id).toBe(mine._id.toString());
  });
});

describe("PATCH /practices/mine", () => {
  const patchMine = (practiceId: string | undefined, body: unknown) =>
    request(app).patch(MINE).set("Authorization", as.DOCTOR(practiceId)).send(body as object);

  it("changes name, address and phone number", async () => {
    const practice = await createPractice();

    const response = await patchMine(practice._id.toString(), {
      name: "  Smile Street Dental  ",
      address: {
        street: "1 Rue de Marseille",
        postalCode: "1000",
        city: "Tunis",
        country: "Tunisia",
      },
      phoneNumber: "+216 71 000 000",
    });

    expect(response.status).toBe(200);
    expect(response.text).toBe("OK");
    expect(await stored(practice._id)).toMatchObject({
      name: "Smile Street Dental",
      address: {
        street: "1 Rue de Marseille",
        postalCode: "1000",
        city: "Tunis",
        country: "Tunisia",
      },
      phoneNumber: "+216 71 000 000",
    });
  });

  it("keeps the slug when the name changes", async () => {
    const practice = await createPractice();

    await patchMine(practice._id.toString(), { name: "A brand new name" });

    const after = await stored(practice._id);
    expect(after!.name).toBe("A brand new name");
    expect(after!.slug).toBe(practice.slug);
  });

  it("changes one address part and keeps the others", async () => {
    const practice = await createPractice({
      address: { street: "Old street", city: "Sfax" },
    });

    await patchMine(practice._id.toString(), { address: { city: "Sousse" } });

    expect((await stored(practice._id))!.address).toEqual({
      street: "Old street",
      city: "Sousse",
    });
  });

  it("removes the phone number and an address part sent as empty text", async () => {
    const practice = await createPractice({
      address: { street: "Old street", city: "Sfax" },
      phoneNumber: "71 000 000",
    });

    const response = await patchMine(practice._id.toString(), {
      address: { street: "" },
      phoneNumber: "",
    });

    expect(response.status).toBe(200);
    const after = await stored(practice._id);
    expect(after!.address).toEqual({ city: "Sfax" });
    expect(after).not.toHaveProperty("phoneNumber");
  });

  it("writes only the whitelisted fields: slug, status, ids and timestamps are ignored", async () => {
    const practice = await createPractice();
    const before = await stored(practice._id);

    const response = await patchMine(practice._id.toString(), {
      slug: "hijacked",
      status: "SUSPENDED",
      _id: fakeObjectId(),
      createdAt: "2000-01-01T00:00:00.000Z",
      somethingElse: true,
      address: { street: "Kept", planet: "Mars" },
    });

    expect(response.status).toBe(200);
    const after = await stored(practice._id);
    expect(after!.slug).toBe(before!.slug);
    expect(after!.status).toBe("ACTIVE");
    expect(after!.createdAt).toEqual(before!.createdAt);
    expect(after).not.toHaveProperty("somethingElse");
    expect(after!.address).toEqual({ street: "Kept" });
    expect(await Practices.countDocuments({ slug: "hijacked" })).toBe(0);
  });

  it("answers 200 and changes nothing for an empty body", async () => {
    const practice = await createPractice();

    const response = await patchMine(practice._id.toString(), {});

    expect(response.status).toBe(200);
    expect((await stored(practice._id))!.name).toBe(practice.name);
  });

  it.each([
    ["an empty name", { name: "   " }, "name"],
    ["a name that is not text", { name: 42 }, "name"],
    ["a name that is too long", { name: "x".repeat(101) }, "name"],
    ["a phone number with letters", { phoneNumber: "call me" }, "phoneNumber"],
    ["an address that is not an object", { address: "Tunis" }, "address"],
    ["an address part that is not text", { address: { city: 7 } }, "address.city"],
  ])("answers 422 naming the field for %s", async (_case, body, field) => {
    const practice = await createPractice();

    const response = await patchMine(practice._id.toString(), body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
    expect((await stored(practice._id))!.name).toBe(practice.name);
  });

  it("answers 404 when the token has no practiceId", async () => {
    const response = await patchMine(undefined, { name: "Nobody's" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Practice not found");
  });

  it("answers 404 when the token's practice does not exist", async () => {
    const response = await patchMine(fakeObjectId(), { name: "Gone" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Practice not found");
  });

  it("answers 403 to a role with READ but not WRITE on PRACTICES", async () => {
    const practice = await createPractice();

    const response = await request(app)
      .patch(MINE)
      .set(
        "Authorization",
        customRoleToken([{ accessPrivilege: "READ", resource: "PRACTICES" }], practice._id.toString())
      )
      .send({ name: "Not allowed" });

    expect(response.status).toBe(403);
    expect((await stored(practice._id))!.name).toBe(practice.name);
  });
});

describe("practice isolation", () => {
  it("a member of practice A never reads or changes practice B", async () => {
    const practiceA = await createPractice();
    const practiceB = await createPractice({ name: "Practice B original" });
    const memberOfA = as.DOCTOR(practiceA._id.toString());
    const b = practiceB._id.toString();

    const readMine = await request(app)
      .get(MINE)
      .query({ id: b })
      .set("Authorization", memberOfA);
    const patchMine = await request(app)
      .patch(MINE)
      .set("Authorization", memberOfA)
      .send({ _id: b, id: b, practiceId: b, name: "Renamed by A" });
    const readB = await request(app).get(`${PRACTICES}/${b}`).set("Authorization", memberOfA);
    const list = await request(app).get(PRACTICES).set("Authorization", memberOfA);
    const suspendB = await request(app)
      .patch(`${PRACTICES}/${b}/status`)
      .set("Authorization", memberOfA)
      .send({ status: "SUSPENDED" });

    expect(readMine.body._id).toBe(practiceA._id.toString());
    expect(patchMine.status).toBe(200);
    expect([readB.status, list.status, suspendB.status]).toEqual([403, 403, 403]);
    expect(await stored(practiceB._id)).toMatchObject({
      name: "Practice B original",
      status: "ACTIVE",
    });
    expect((await stored(practiceA._id))!.name).toBe("Renamed by A");
  });
});

describe("GET /practices", () => {
  const list = (query: Record<string, unknown> = {}) =>
    request(app).get(PRACTICES).query(query).set("Authorization", as.GOD());

  it("lists practices with the pagination contract", async () => {
    const marker = unique();
    for (let i = 0; i < 3; i++) await createPractice({ name: `Listed ${marker} ${i}` });

    const response = await list({ keyword: marker, limit: 2, page: 1 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      totalCount: 3,
      totalPages: 2,
      currentPage: 1,
      hasNextPage: true,
      hasPreviousPage: false,
    });
    expect(response.body.items).toHaveLength(2);
  });

  it("searches name, slug and city, case-insensitively and literally", async () => {
    const marker = unique();
    const byName = await createPractice({ name: `Name ${marker}` });
    const byCity = await createPractice({ address: { city: `City-${marker.toUpperCase()}` } });
    await createPractice({ name: "a.b" });

    const response = await list({ keyword: marker });
    const regexLike = await list({ keyword: "a.b" });

    expect(response.body.items.map((p: { _id: string }) => p._id).sort()).toEqual(
      [byName._id.toString(), byCity._id.toString()].sort()
    );
    expect(regexLike.body.items.every((p: { name: string }) => p.name.includes("a.b"))).toBe(true);
  });

  it("sorts by name ascending", async () => {
    const marker = unique();
    await createPractice({ name: `B ${marker}` });
    await createPractice({ name: `A ${marker}` });
    await createPractice({ name: `C ${marker}` });

    const response = await list({ keyword: marker, "sort-field": "name", "sort-direction": "asc" });

    expect(response.body.items.map((p: { name: string }) => p.name)).toEqual([
      `A ${marker}`,
      `B ${marker}`,
      `C ${marker}`,
    ]);
  });

  it("answers an empty page with zero counts", async () => {
    const response = await list({ keyword: `none-${unique()}` });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [],
      totalCount: 0,
      totalPages: 0,
      currentPage: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it.each([
    ["page", { page: 0 }],
    ["limit", { limit: 101 }],
    ["sort-field", { "sort-field": "address" }],
    ["sort-direction", { "sort-direction": "up" }],
  ])("answers 422 naming %s", async (field, query) => {
    const response = await list(query);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("GET /practices/:id", () => {
  it("answers the practice to an admin", async () => {
    const practice = await createPractice();

    const response = await request(app)
      .get(`${PRACTICES}/${practice._id}`)
      .set("Authorization", as.GOD());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ _id: practice._id.toString(), name: practice.name });
  });

  it("answers 404 for an unknown id", async () => {
    const response = await request(app)
      .get(`${PRACTICES}/${fakeObjectId()}`)
      .set("Authorization", as.GOD());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Practice not found");
  });

  it("answers 422 naming id when it is not an id", async () => {
    const response = await request(app)
      .get(`${PRACTICES}/not-an-id`)
      .set("Authorization", as.GOD());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("PATCH /practices/:id/status", () => {
  const setStatus = (id: string, body: unknown) =>
    request(app)
      .patch(`${PRACTICES}/${id}/status`)
      .set("Authorization", as.GOD())
      .send(body as object);

  it("suspends and reactivates a practice", async () => {
    const practice = await createPractice();

    const suspended = await setStatus(practice._id.toString(), { status: "SUSPENDED" });
    const afterSuspend = (await stored(practice._id))!.status;
    const reactivated = await setStatus(practice._id.toString(), { status: "ACTIVE" });

    expect([suspended.status, reactivated.status]).toEqual([200, 200]);
    expect(suspended.text).toBe("OK");
    expect(afterSuspend).toBe("SUSPENDED");
    expect((await stored(practice._id))!.status).toBe("ACTIVE");
  });

  it("changes nothing but the status", async () => {
    const practice = await createPractice({ phoneNumber: "71 000 000" });

    await setStatus(practice._id.toString(), {
      status: "SUSPENDED",
      name: "Renamed",
      slug: "renamed",
    });

    expect(await stored(practice._id)).toMatchObject({
      name: practice.name,
      slug: practice.slug,
      phoneNumber: "71 000 000",
      status: "SUSPENDED",
    });
  });

  it.each([
    ["a missing status", {}],
    ["an unknown status", { status: "CLOSED" }],
    ["a lower-case status", { status: "active" }],
  ])("answers 422 naming status for %s", async (_case, body) => {
    const practice = await createPractice();

    const response = await setStatus(practice._id.toString(), body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["status"]);
  });

  it("answers 404 for an unknown id", async () => {
    const response = await setStatus(fakeObjectId(), { status: "SUSPENDED" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Practice not found");
  });

  it("answers 422 naming id when it is not an id", async () => {
    const response = await setStatus("nope", { status: "SUSPENDED" });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain("id");
  });
});
