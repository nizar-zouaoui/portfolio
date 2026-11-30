import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Acts from "models/acts";
import {
  app,
  as,
  BASE,
  createAct,
  fieldPaths,
  newAct,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const ACTS = `${BASE}/acts`;

const list = (query: Record<string, unknown> = {}) =>
  request(app).get(ACTS).query(query).set("Authorization", as.DOCTOR());

describe("POST /acts", () => {
  it("creates the act", async () => {
    const body = newAct({ price: "95.5" });

    const response = await request(app)
      .post(ACTS)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(201);
    expect(await Acts.findOne({ name: body.name }).lean()).toMatchObject({
      price: 95.5,
      description: body.description,
    });
  });

  it("ignores fields the route does not allow", async () => {
    const body = { ...newAct(), _id: fakeObjectId(), createdAt: "2000-01-01" };

    await request(app).post(ACTS).set("Authorization", as.DOCTOR()).send(body);

    const act = await Acts.findOne({ name: body.name }).lean();
    expect(act!._id.toString()).not.toBe(body._id);
  });

  it("answers 400 naming name when it is taken", async () => {
    const existing = await createAct();

    const response = await request(app)
      .post(ACTS)
      .set("Authorization", as.DOCTOR())
      .send(newAct({ name: existing.name }));

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["name"]);
  });

  it.each([
    ["name is missing", { name: undefined }, "name"],
    ["name is blank", { name: "  " }, "name"],
    ["name is an array", { name: ["x"] }, "name"],
    ["price is missing", { price: undefined }, "price"],
    ["price is negative", { price: -1 }, "price"],
    ["price is not a number", { price: "cheap" }, "price"],
    ["price is an array", { price: [1, 2] }, "price"],
    ["description is missing", { description: undefined }, "description"],
  ])("answers 422 naming the field when %s", async (_case, change, field) => {
    const response = await request(app)
      .post(ACTS)
      .set("Authorization", as.DOCTOR())
      .send(newAct(change));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("GET /acts", () => {
  it("answers a page with the counts", async () => {
    const tag = `Page-${unique()}`;
    for (const suffix of ["a", "b", "c"]) await createAct({ name: `${tag} ${suffix}` });

    const response = await list({ keyword: tag, limit: 2 });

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

  it("answers zeros, not nulls, when nothing matches", async () => {
    const response = await list({ keyword: `none-${unique()}` });

    expect(response.body).toEqual({
      items: [],
      totalCount: 0,
      totalPages: 0,
      currentPage: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it("searches the keyword as literal text", async () => {
    const tag = `Lit-${unique()}`;
    await createAct({ name: `${tag} (crown)` });

    const literal = await list({ keyword: `${tag} (crown)` });
    const pattern = await list({ keyword: "c.own" });

    expect(literal.body.totalCount).toBe(1);
    expect(pattern.body.totalCount).toBe(0);
  });

  it("searches descriptions too", async () => {
    const tag = `desc-${unique()}`;
    await createAct({ description: `About ${tag}` });

    const response = await list({ keyword: tag });

    expect(response.body.totalCount).toBe(1);
  });

  it("sorts by price", async () => {
    const tag = `Sort-${unique()}`;
    await createAct({ name: `${tag} b`, price: 20 });
    await createAct({ name: `${tag} a`, price: 10 });

    const response = await list({
      keyword: tag,
      "sort-field": "price",
      "sort-direction": "asc",
    });

    expect(response.body.items.map((act: { price: number }) => act.price)).toEqual([
      10, 20,
    ]);
  });

  it.each([
    ["limit is 0", { limit: 0 }, "limit"],
    ["limit is above 100", { limit: 500 }, "limit"],
    ["page is negative", { page: -2 }, "page"],
    ["sort-field is not an act field", { "sort-field": "__v" }, "sort-field"],
    ["sort-direction is unknown", { "sort-direction": "sideways" }, "sort-direction"],
  ])("answers 422 naming the parameter when %s", async (_case, query, field) => {
    const response = await list(query);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
  });
});

describe("GET /acts/:id", () => {
  it("answers the act", async () => {
    const act = await createAct();

    const response = await request(app)
      .get(`${ACTS}/${act._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ name: act.name, price: act.price });
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .get(`${ACTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app).get(`${ACTS}/nope`).set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("PATCH /acts/:id", () => {
  it("updates the fields sent", async () => {
    const act = await createAct();

    const response = await request(app)
      .patch(`${ACTS}/${act._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ price: 150 });

    expect(response.status).toBe(200);
    expect(await Acts.findById(act._id).lean()).toMatchObject({
      price: 150,
      name: act.name,
    });
  });

  it("does not let the body inject update operators", async () => {
    const act = await createAct();

    await request(app)
      .patch(`${ACTS}/${act._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ $unset: { name: 1 }, __v: 99 });

    expect(await Acts.findById(act._id).lean()).toMatchObject({ name: act.name });
  });

  it("answers 400 naming name when it is taken", async () => {
    const existing = await createAct();
    const act = await createAct();

    const response = await request(app)
      .patch(`${ACTS}/${act._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ name: existing.name });

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["name"]);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .patch(`${ACTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR())
      .send({ price: 1 });

    expect(response.status).toBe(404);
  });

  it.each([
    ["price is negative", { price: -5 }, "price"],
    ["name is empty", { name: "" }, "name"],
  ])("answers 422 naming the field when %s", async (_case, body, field) => {
    const act = await createAct();

    const response = await request(app)
      .patch(`${ACTS}/${act._id}`)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("DELETE /acts/:id", () => {
  it("archives the act instead of deleting it", async () => {
    const act = await createAct();

    const response = await request(app)
      .delete(`${ACTS}/${act._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    const stored = await Acts.findById(act._id).lean();
    expect(stored).toMatchObject({ name: act.name, price: act.price, archived: true });
    expect(stored!.archivedAt).toBeInstanceOf(Date);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .delete(`${ACTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .delete(`${ACTS}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
  });
});
