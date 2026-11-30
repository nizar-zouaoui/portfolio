/**
 * The public doctor search and doctor page: no token, only listed doctors of
 * ACTIVE practices, only the public fields.
 */
import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import DoctorProfiles from "models/doctorProfiles";
import Practices from "models/practices";
import {
  app,
  as,
  BASE,
  createPractice,
  fieldPaths,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A status change calls the medical-histories API; no request leaves the process.
vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

import { PUBLIC_DOCTOR_KEYS, PUBLIC_PRACTICE_KEYS } from "helpers/publicDoctors";

useTestDatabase();

const DOCTORS = `${BASE}/public/doctors`;

/** The exact keys a public doctor may have, and its practice. */
const ALLOWED_DOCTOR_KEYS = [
  "doctorId",
  "slug",
  "displayName",
  "title",
  "specialities",
  "languages",
  "bio",
  "practice",
];
const ALLOWED_PRACTICE_KEYS = [
  "name",
  "slug",
  "city",
  "street",
  "postalCode",
  "country",
  "phoneNumber",
];

const expectOnlyPublicKeys = (doctor: Record<string, unknown>) => {
  for (const key of Object.keys(doctor)) expect(ALLOWED_DOCTOR_KEYS).toContain(key);
  for (const key of Object.keys(doctor.practice as object))
    expect(ALLOWED_PRACTICE_KEYS).toContain(key);
};

/** A profile saved directly in the database, listed unless told otherwise. */
const createProfile = (practiceId: string, overrides: Record<string, unknown> = {}) => {
  const id = unique();
  return DoctorProfiles.create({
    userId: fakeObjectId(),
    practiceId,
    slug: `doctor-${id}`,
    displayName: `Doctor ${id}`,
    specialities: [],
    languages: [],
    isListed: true,
    ...overrides,
  });
};

const fullPractice = (overrides: Record<string, unknown> = {}) =>
  createPractice({
    address: {
      street: "12 Rue de Marseille",
      postalCode: "1000",
      city: "Tunis",
      country: "Tunisia",
    },
    phoneNumber: "+216 71 000 000",
    ...overrides,
  });

const search = (query: Record<string, unknown> = {}) =>
  request(app).get(DOCTORS).query(query);

const slugs = (body: { items: { slug: string }[] }) => body.items.map((d) => d.slug);

beforeEach(async () => {
  // Every test starts from an empty search.
  await Promise.all([DoctorProfiles.deleteMany({}), Practices.deleteMany({})]);
});

describe("the public routes need no token", () => {
  it("answers the search without an Authorization header", async () => {
    const response = await search();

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

  it("ignores an invalid Authorization header instead of answering 401", async () => {
    const practice = await fullPractice();
    const profile = await createProfile(practice._id.toString());

    const listed = await search().set("Authorization", "Bearer not-a-token");
    const page = await request(app)
      .get(`${DOCTORS}/${profile.slug}`)
      .set("Authorization", "Bearer not-a-token");

    expect(listed.status).toBe(200);
    expect(page.status).toBe(200);
  });

  it("answers a signed-in caller exactly as an anonymous one", async () => {
    const practice = await fullPractice();
    await createProfile(practice._id.toString());

    const anonymous = await search();
    const signedIn = await search().set("Authorization", as.GOD(practice._id.toString()));

    expect(signedIn.body).toEqual(anonymous.body);
  });
});

describe("visibility", () => {
  it("shows a listed doctor of an ACTIVE practice in the search and on its page", async () => {
    const practice = await fullPractice();
    const profile = await createProfile(practice._id.toString());

    expect(slugs((await search()).body)).toEqual([profile.slug]);
    expect((await request(app).get(`${DOCTORS}/${profile.slug}`)).status).toBe(200);
  });

  it("hides an unlisted doctor: not in the search, and its page is a 404", async () => {
    const practice = await fullPractice();
    const hidden = await createProfile(practice._id.toString(), { isListed: false });

    expect((await search()).body.totalCount).toBe(0);
    const response = await request(app).get(`${DOCTORS}/${hidden.slug}`);
    expect(response.status).toBe(404);
  });

  it("hides the doctors of a suspended practice at once, and shows them again on reactivation", async () => {
    const practice = await fullPractice();
    const profile = await createProfile(practice._id.toString());
    const other = await fullPractice({ name: "Still Active" });
    const otherProfile = await createProfile(other._id.toString());

    await practice.updateOne({ status: PRACTICE_STATUS.SUSPENDED });

    expect(slugs((await search()).body)).toEqual([otherProfile.slug]);
    expect((await request(app).get(`${DOCTORS}/${profile.slug}`)).status).toBe(404);

    await practice.updateOne({ status: PRACTICE_STATUS.ACTIVE });

    expect((await search()).body.totalCount).toBe(2);
    expect((await request(app).get(`${DOCTORS}/${profile.slug}`)).status).toBe(200);
  });

  it("hides a profile whose practice does not exist or whose practice id is malformed", async () => {
    const missing = await createProfile(fakeObjectId());
    const malformed = await createProfile("not-an-id");

    expect((await search()).body.totalCount).toBe(0);
    expect((await request(app).get(`${DOCTORS}/${missing.slug}`)).status).toBe(404);
    expect((await request(app).get(`${DOCTORS}/${malformed.slug}`)).status).toBe(404);
  });

  it("answers the same 404 for an unknown, an unlisted, a suspended and a malformed slug", async () => {
    const active = await fullPractice();
    const suspended = await fullPractice({ status: PRACTICE_STATUS.SUSPENDED });
    const unlisted = await createProfile(active._id.toString(), { isListed: false });
    const ofSuspended = await createProfile(suspended._id.toString());

    const bodies = [];
    for (const slug of [
      "no-such-doctor",
      unlisted.slug,
      ofSuspended.slug,
      "Not_A_Slug",
      "x".repeat(81),
      "%24where",
    ]) {
      const response = await request(app).get(`${DOCTORS}/${slug}`);
      expect(response.status).toBe(404);
      bodies.push(response.body.message);
    }
    expect(new Set(bodies)).toEqual(new Set(["Doctor not found"]));
  });
});

describe("the public answer", () => {
  it("has exactly the public keys, with the practice's public fields", async () => {
    const practice = await fullPractice({ name: "Smile Street" });
    const profile = await createProfile(practice._id.toString(), {
      displayName: "Amira Ben Salah",
      title: "Dr.",
      specialities: ["Orthodontics"],
      languages: ["Arabic", "French"],
      bio: "<b>Hello</b>",
    });

    const listed = await search();
    const page = await request(app).get(`${DOCTORS}/${profile.slug}`);

    const expected = {
      doctorId: profile.userId,
      slug: profile.slug,
      displayName: "Amira Ben Salah",
      title: "Dr.",
      specialities: ["Orthodontics"],
      languages: ["Arabic", "French"],
      bio: "<b>Hello</b>",
      practice: {
        name: "Smile Street",
        slug: practice.slug,
        city: "Tunis",
        street: "12 Rue de Marseille",
        postalCode: "1000",
        country: "Tunisia",
        phoneNumber: "+216 71 000 000",
      },
    };
    expect(page.body).toEqual(expected);
    expect(listed.body.items).toEqual([expected]);
    expect(Object.keys(page.body).sort()).toEqual([...ALLOWED_DOCTOR_KEYS].sort());
    expect(Object.keys(page.body.practice).sort()).toEqual([...ALLOWED_PRACTICE_KEYS].sort());
  });

  it("never contains ids other than the doctor's account id, the listing flag, the status or timestamps", async () => {
    const practice = await fullPractice();
    const profile = await createProfile(practice._id.toString(), { title: "Dr.", bio: "Bio" });

    const listed = await search();
    const page = await request(app).get(`${DOCTORS}/${profile.slug}`);

    for (const doctor of [listed.body.items[0], page.body]) {
      expectOnlyPublicKeys(doctor);
      // The account id is public only as doctorId (the key of its free slots).
      expect(doctor.doctorId).toBe(profile.userId);
      const { doctorId: _doctorId, ...rest } = doctor;
      const text = JSON.stringify(rest);
      expect(text).not.toContain(profile.userId);
      expect(text).not.toContain("userId");
      expect(text).not.toContain(practice._id.toString());
      expect(text).not.toContain(profile._id.toString());
      expect(text).not.toContain("ACTIVE");
      expect(text).not.toContain("isListed");
      expect(text).not.toContain("createdAt");
    }
  });

  it("leaves out the fields a doctor or practice does not have", async () => {
    const practice = await createPractice();
    const profile = await createProfile(practice._id.toString());

    const page = await request(app).get(`${DOCTORS}/${profile.slug}`);

    expect(page.body).toEqual({
      doctorId: profile.userId,
      slug: profile.slug,
      displayName: profile.displayName,
      specialities: [],
      languages: [],
      practice: { name: practice.name, slug: practice.slug },
    });
  });

  it("names the same keys as the projection's own allow-lists", () => {
    expect([...PUBLIC_DOCTOR_KEYS].sort()).toEqual([...ALLOWED_DOCTOR_KEYS].sort());
    expect([...PUBLIC_PRACTICE_KEYS].sort()).toEqual([...ALLOWED_PRACTICE_KEYS].sort());
  });
});

describe("GET /public/doctors filters", () => {
  const seed = async () => {
    const tunis = await fullPractice({ name: "Lac Dental" });
    const sfax = await fullPractice({
      name: "Sfax Smile",
      address: { city: "Sfax" },
    });
    const amira = await createProfile(tunis._id.toString(), {
      displayName: "Amira Ben Salah",
      specialities: ["Orthodontics", "Implants"],
    });
    const karim = await createProfile(tunis._id.toString(), {
      displayName: "Karim Haddad",
      specialities: ["Endodontics"],
    });
    const leila = await createProfile(sfax._id.toString(), {
      displayName: "Leila Mansour",
      specialities: ["Orthodontics"],
    });
    return { amira, karim, leila };
  };

  it("filters by city, case-insensitively and ignoring surrounding spaces", async () => {
    const { amira, karim } = await seed();

    expect(slugs((await search({ city: "  tUNIS " })).body)).toEqual([amira.slug, karim.slug]);
  });

  it("matches q in the display name, a speciality or the practice name", async () => {
    const { amira, karim, leila } = await seed();

    expect(slugs((await search({ q: "haddad" })).body)).toEqual([karim.slug]);
    expect(slugs((await search({ q: "ORTHO" })).body)).toEqual([amira.slug, leila.slug]);
    expect(slugs((await search({ q: "sfax smile" })).body)).toEqual([leila.slug]);
  });

  it("matches a whole speciality only", async () => {
    const { amira, leila } = await seed();

    expect(slugs((await search({ speciality: "orthodontics" })).body)).toEqual([
      amira.slug,
      leila.slug,
    ]);
    expect((await search({ speciality: "Ortho" })).body.totalCount).toBe(0);
  });

  it("combines every filter", async () => {
    const { leila } = await seed();

    expect(
      slugs((await search({ city: "sfax", q: "leila", speciality: "Orthodontics" })).body)
    ).toEqual([leila.slug]);
    expect((await search({ city: "tunis", q: "leila" })).body.totalCount).toBe(0);
  });

  it("treats empty or blank filters as no filter", async () => {
    await seed();

    expect((await search({ city: "", q: "   ", speciality: "" })).body.totalCount).toBe(3);
  });

  it.each([".*", "^", "(", "[a-z]", "\\", "a|b", "$where", "+", "?"])(
    "treats %j literally, never as a pattern",
    async (text) => {
      await seed();

      for (const name of ["city", "q", "speciality"]) {
        const response = await search({ [name]: text });
        expect(response.status).toBe(200);
        expect(response.body.totalCount).toBe(0);
      }
    }
  );

  it("finds text that contains pattern characters literally", async () => {
    const practice = await fullPractice({ name: "Smile (Lac) Centre" });
    const profile = await createProfile(practice._id.toString(), {
      specialities: ["C++ dentistry"],
    });

    expect(slugs((await search({ q: "(lac)" })).body)).toEqual([profile.slug]);
    expect(slugs((await search({ speciality: "c++ DENTISTRY" })).body)).toEqual([profile.slug]);
  });
});

describe("GET /public/doctors pagination and order", () => {
  it("sorts by display name ignoring case, then by id, and pages without overlap", async () => {
    const practice = await fullPractice();
    const id = practice._id.toString();
    for (const name of ["delta", "Alpha", "charlie", "Bravo", "alpha"])
      await createProfile(id, { displayName: name });

    const first = await search({ limit: 2, page: 1 });
    const second = await search({ limit: 2, page: 2 });
    const third = await search({ limit: 2, page: 3 });

    const names = [...first.body.items, ...second.body.items, ...third.body.items].map(
      (d: { displayName: string }) => d.displayName
    );
    expect(names).toEqual(["Alpha", "alpha", "Bravo", "charlie", "delta"]);
    expect(first.body).toMatchObject({
      totalCount: 5,
      totalPages: 3,
      currentPage: 1,
      hasNextPage: true,
      hasPreviousPage: false,
    });
    expect(third.body).toMatchObject({
      currentPage: 3,
      hasNextPage: false,
      hasPreviousPage: true,
    });
    expect(third.body.items).toHaveLength(1);
  });

  it("answers the same order twice", async () => {
    const practice = await fullPractice();
    for (let i = 0; i < 6; i++)
      await createProfile(practice._id.toString(), { displayName: "Same Name" });

    const one = await search({ limit: 50 });
    const two = await search({ limit: 50 });

    expect(slugs(one.body)).toEqual(slugs(two.body));
  });

  it("uses page 1 and 10 items by default and accepts a limit of 50", async () => {
    const practice = await fullPractice();
    await DoctorProfiles.insertMany(
      Array.from({ length: 12 }, (_, i) => ({
        userId: fakeObjectId(),
        practiceId: practice._id.toString(),
        slug: `bulk-${i}`,
        displayName: `Bulk ${String(i).padStart(2, "0")}`,
        isListed: true,
      }))
    );

    const byDefault = await search();
    const fifty = await search({ limit: 50 });

    expect(byDefault.body.items).toHaveLength(10);
    expect(byDefault.body).toMatchObject({ currentPage: 1, totalCount: 12, totalPages: 2 });
    expect(fifty.body.items).toHaveLength(12);
  });

  it("answers an empty page past the end with the right counts", async () => {
    const practice = await fullPractice();
    await createProfile(practice._id.toString());

    const response = await search({ page: 5 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      items: [],
      totalCount: 1,
      totalPages: 1,
      currentPage: 5,
      hasNextPage: false,
      hasPreviousPage: true,
    });
  });
});

describe("GET /public/doctors validation", () => {
  it.each([
    ["limit above 50", { limit: 51 }, "limit"],
    ["limit 0", { limit: 0 }, "limit"],
    ["limit not a number", { limit: "ten" }, "limit"],
    ["negative limit", { limit: -1 }, "limit"],
    ["decimal limit", { limit: 2.5 }, "limit"],
    ["page 0", { page: 0 }, "page"],
    ["page above 10000", { page: 10001 }, "page"],
    ["page not a number", { page: "x" }, "page"],
    ["city over 100", { city: "x".repeat(101) }, "city"],
    ["q over 100", { q: "x".repeat(101) }, "q"],
    ["speciality over 100", { speciality: "x".repeat(101) }, "speciality"],
    ["city twice", { city: ["Tunis", "Sfax"] }, "city"],
    ["q as an object", { "q[$ne]": "x" }, "q"],
  ])("answers 422 naming the parameter for %s", async (_label, query, path) => {
    const response = await search(query);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(path);
  });

  it("accepts a text of exactly 100 characters", async () => {
    expect((await search({ q: "x".repeat(100) })).status).toBe(200);
  });
});
