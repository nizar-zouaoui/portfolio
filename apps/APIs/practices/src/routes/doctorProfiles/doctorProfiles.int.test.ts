/**
 * The doctor's own profile: GET and PUT /doctor-profiles/mine. The account
 * and the practice come from the token only; a doctor can never read or
 * change another account's profile.
 */
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import { bearer, fakeObjectId, tokenForRole } from "@nizar-repo/route-protection/testing";
import DoctorProfiles from "models/doctorProfiles";
import { LISTING_REFUSED_MESSAGE } from "services/doctorProfiles";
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
import { normaliseTags } from "validators/doctorProfiles";
import { describe, expect, it, vi } from "vitest";

// A status change calls the medical-histories API; no request leaves the process.
vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

useTestDatabase();

const MINE = `${BASE}/doctor-profiles/mine`;

/** A doctor account: a fixed user id, in `practiceId`. */
const doctor = (practiceId: string, userId = fakeObjectId()) => ({
  userId,
  practiceId,
  auth: bearer(tokenForRole(doctorRole, { userId, practiceId })),
});

const activePractice = async () => (await createPractice())._id.toString();

const save = (auth: string, body: unknown) =>
  request(app).put(MINE).set("Authorization", auth).send(body as object);

const read = (auth: string) => request(app).get(MINE).set("Authorization", auth);

const profileOf = (userId: string) => DoctorProfiles.findOne({ userId }).lean();

describe("GET /doctor-profiles/mine", () => {
  it("answers 404 before the first save", async () => {
    const me = doctor(await activePractice());

    const response = await read(me.auth);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Doctor profile not found",
      timestamp: expect.any(String),
    });
  });

  it("answers the caller's own profile", async () => {
    const me = doctor(await activePractice());
    await save(me.auth, { displayName: "Amira Ben Salah", title: "Dr." });

    const response = await read(me.auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      userId: me.userId,
      practiceId: me.practiceId,
      slug: "amira-ben-salah",
      displayName: "Amira Ben Salah",
      title: "Dr.",
      specialities: [],
      languages: [],
      isListed: false,
    });
  });

  it("answers 403 No practice to a token without a practice", async () => {
    const response = await read(as.DOCTOR());

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("No practice");
  });

  it("answers 403 to a USER, even in a practice", async () => {
    const response = await read(as.USER(await activePractice()));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });
});

describe("PUT /doctor-profiles/mine: creating and updating", () => {
  it("creates the profile (201) with the account and practice of the token", async () => {
    const me = doctor(await activePractice());

    const response = await save(me.auth, {
      displayName: "  Karim Haddad  ",
      title: " Dr. ",
      specialities: ["Orthodontics", " Implants "],
      languages: ["Arabic", "French"],
      bio: "  Twenty years of practice.  ",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      userId: me.userId,
      practiceId: me.practiceId,
      slug: "karim-haddad",
      displayName: "Karim Haddad",
      title: "Dr.",
      specialities: ["Orthodontics", "Implants"],
      languages: ["Arabic", "French"],
      bio: "Twenty years of practice.",
      isListed: false,
    });
    expect(await DoctorProfiles.countDocuments({ userId: me.userId })).toBe(1);
  });

  it("updates the profile (200) and keeps the fields that were not sent", async () => {
    const me = doctor(await activePractice());
    await save(me.auth, {
      displayName: "Leila Mansour",
      title: "Dr.",
      specialities: ["Endodontics"],
      bio: "Root canals.",
    });

    const response = await save(me.auth, { displayName: "Leila Mansour-Trabelsi" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      displayName: "Leila Mansour-Trabelsi",
      title: "Dr.",
      specialities: ["Endodontics"],
      bio: "Root canals.",
    });
    expect(await DoctorProfiles.countDocuments({ userId: me.userId })).toBe(1);
  });

  it("clears title and bio with an empty text and replaces the lists", async () => {
    const me = doctor(await activePractice());
    await save(me.auth, {
      displayName: "Sami Jaziri",
      title: "Dr.",
      bio: "Something",
      specialities: ["A", "B"],
    });

    await save(me.auth, { displayName: "Sami Jaziri", title: "", bio: "  ", specialities: [] });

    const stored = await profileOf(me.userId);
    expect(stored?.title).toBeUndefined();
    expect(stored?.bio).toBeUndefined();
    expect(stored?.specialities).toEqual([]);
  });

  it("removes duplicate specialities and languages ignoring case, and empty entries", async () => {
    const me = doctor(await activePractice());

    const response = await save(me.auth, {
      displayName: "Nour Gharbi",
      specialities: ["Implants", "implants", " IMPLANTS ", "", "Orthodontics"],
      languages: ["French", "french", "Arabic", "   "],
    });

    expect(response.status).toBe(201);
    expect(response.body.specialities).toEqual(["Implants", "Orthodontics"]);
    expect(response.body.languages).toEqual(["French", "Arabic"]);
  });

  it("follows the token's practice when the doctor was moved to another one", async () => {
    const userId = fakeObjectId();
    const before = doctor(await activePractice(), userId);
    const after = doctor(await activePractice(), userId);
    await save(before.auth, { displayName: "Moved Doctor" });

    await save(after.auth, { displayName: "Moved Doctor" });

    expect((await profileOf(userId))?.practiceId).toBe(after.practiceId);
  });
});

describe("PUT /doctor-profiles/mine: only the caller's own profile", () => {
  it("never writes userId, practiceId, slug or anything else from the body", async () => {
    const me = doctor(await activePractice());
    const other = doctor(await activePractice());
    await save(other.auth, { displayName: "Other Doctor" });
    await save(me.auth, { displayName: "Me Myself" });

    const response = await save(me.auth, {
      displayName: "Me Myself",
      userId: other.userId,
      practiceId: other.practiceId,
      slug: "stolen-slug",
      _id: fakeObjectId(),
      createdAt: "2000-01-01T00:00:00.000Z",
      status: "ACTIVE",
      email: "someone@example.test",
    });

    expect(response.status).toBe(200);
    const stored = await profileOf(me.userId);
    expect(stored).toMatchObject({
      userId: me.userId,
      practiceId: me.practiceId,
      slug: "me-myself",
    });
    expect(stored).not.toHaveProperty("status");
    expect(stored).not.toHaveProperty("email");
    expect(new Date(stored!.createdAt!).getFullYear()).not.toBe(2000);
    // The other doctor's profile is untouched.
    expect(await profileOf(other.userId)).toMatchObject({
      userId: other.userId,
      practiceId: other.practiceId,
      displayName: "Other Doctor",
      slug: "other-doctor",
    });
  });

  it("gives another doctor of the same practice its own profile, never the caller's", async () => {
    const practiceId = await activePractice();
    const me = doctor(practiceId);
    const colleague = doctor(practiceId);
    await save(me.auth, { displayName: "Shared Practice One", bio: "Mine" });

    expect((await read(colleague.auth)).status).toBe(404);
    const response = await save(colleague.auth, { displayName: "Shared Practice Two" });

    expect(response.status).toBe(201);
    expect((await profileOf(me.userId))?.displayName).toBe("Shared Practice One");
    expect((await read(me.auth)).body.bio).toBe("Mine");
    expect((await read(colleague.auth)).body.displayName).toBe("Shared Practice Two");
  });

  it("gives a doctor of another practice its own profile, never the caller's", async () => {
    const me = doctor(await activePractice());
    const stranger = doctor(await activePractice());
    await save(me.auth, { displayName: "Practice A Doctor" });

    expect((await read(stranger.auth)).status).toBe(404);
    await save(stranger.auth, { displayName: "Practice B Doctor" });

    expect((await profileOf(me.userId))?.displayName).toBe("Practice A Doctor");
  });

  it("answers 403 No practice to a token without a practice and writes nothing", async () => {
    const userId = fakeObjectId();

    const response = await save(bearer(tokenForRole(doctorRole, { userId })), {
      displayName: "No Practice",
    });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("No practice");
    expect(await profileOf(userId)).toBeNull();
  });

  it("answers 403 No practice to a malformed practice id and writes nothing", async () => {
    const userId = fakeObjectId();

    const response = await save(
      bearer(tokenForRole(doctorRole, { userId, practiceId: "not-a-practice" })),
      { displayName: "Bad Practice" }
    );

    expect(response.status).toBe(403);
    expect(await profileOf(userId)).toBeNull();
  });

  it("answers 403 to a USER and writes nothing", async () => {
    const userId = fakeObjectId();

    const response = await save(
      bearer(tokenForRole(userRole, { userId, practiceId: await activePractice() })),
      { displayName: "Patient" }
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
    expect(await profileOf(userId)).toBeNull();
  });

  it("lets an administrator in a practice keep a profile of its own", async () => {
    const userId = fakeObjectId();
    const auth = bearer(tokenForRole(godRole, { userId, practiceId: await activePractice() }));

    expect((await save(auth, { displayName: "Admin Doctor" })).status).toBe(201);
  });
});

describe("PUT /doctor-profiles/mine: slugs", () => {
  it("adds a numeric suffix when the slug is taken", async () => {
    const name = `Hela ${unique()}`;
    const first = doctor(await activePractice());
    const second = doctor(await activePractice());
    const third = doctor(await activePractice());

    const a = await save(first.auth, { displayName: name });
    const b = await save(second.auth, { displayName: name });
    const c = await save(third.auth, { displayName: name.toUpperCase() });

    expect(b.body.slug).toBe(`${a.body.slug}-2`);
    expect(c.body.slug).toBe(`${a.body.slug}-3`);
  });

  it("keeps the slug when the display name changes", async () => {
    const me = doctor(await activePractice());
    const created = await save(me.auth, { displayName: `Old Name ${unique()}` });

    const renamed = await save(me.auth, { displayName: "A Completely New Name" });

    expect(renamed.body.slug).toBe(created.body.slug);
    expect((await profileOf(me.userId))?.slug).toBe(created.body.slug);
  });

  it("falls back to doctor for a name without Latin letters or digits", async () => {
    await DoctorProfiles.deleteMany({ slug: /^doctor(-[0-9]+)?$/ });
    const me = doctor(await activePractice());

    const response = await save(me.auth, { displayName: "سامي" });

    expect(response.status).toBe(201);
    expect(response.body.slug).toBe("doctor");
    expect(response.body.displayName).toBe("سامي");
  });

  it("gives different slugs to doctors saving the same name at the same time", async () => {
    const name = `Rania ${unique()}`;
    const doctors = await Promise.all([1, 2, 3, 4].map(async () => doctor(await activePractice())));

    const responses = await Promise.all(doctors.map((d) => save(d.auth, { displayName: name })));

    expect(responses.map((r) => r.status)).toEqual([201, 201, 201, 201]);
    expect(new Set(responses.map((r) => r.body.slug)).size).toBe(4);
  });
});

describe("PUT /doctor-profiles/mine: a concurrent first save", () => {
  it("creates exactly one profile and answers both requests without a 500", async () => {
    const me = doctor(await activePractice());

    const responses = await Promise.all([
      save(me.auth, { displayName: "Twice At Once", bio: "first" }),
      save(me.auth, { displayName: "Twice At Once", bio: "second" }),
      save(me.auth, { displayName: "Twice At Once", bio: "third" }),
    ]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(await DoctorProfiles.countDocuments({ userId: me.userId })).toBe(1);
    const slugs = new Set(responses.map((r) => r.body.slug));
    expect(slugs.size).toBe(1);
  });
});

describe("PUT /doctor-profiles/mine: listing", () => {
  it("lists the profile when the practice is ACTIVE", async () => {
    const me = doctor(await activePractice());

    const response = await save(me.auth, { displayName: "Listed Doctor", isListed: true });

    expect(response.status).toBe(201);
    expect(response.body.isListed).toBe(true);
  });

  it.each([
    ["suspended", { status: PRACTICE_STATUS.SUSPENDED }],
  ])("refuses isListed true with 422 when the practice is %s", async (_label, overrides) => {
    const practiceId = (await createPractice(overrides))._id.toString();
    const me = doctor(practiceId);

    const response = await save(me.auth, { displayName: "Suspended Doctor", isListed: true });

    expect(response.status).toBe(422);
    expect(response.body.message).toBe(LISTING_REFUSED_MESSAGE);
    expect(fieldPaths(response.body)).toEqual(["isListed"]);
    expect(await profileOf(me.userId)).toBeNull();
  });

  it("refuses isListed true when the practice does not exist", async () => {
    const me = doctor(fakeObjectId());

    const response = await save(me.auth, { displayName: "Ghost Practice", isListed: true });

    expect(response.status).toBe(422);
  });

  it("refuses to list an existing profile after its practice was suspended, and changes nothing", async () => {
    const practice = await createPractice();
    const me = doctor(practice._id.toString());
    await save(me.auth, { displayName: "Was Fine", isListed: false });
    await practice.updateOne({ status: PRACTICE_STATUS.SUSPENDED });

    const response = await save(me.auth, { displayName: "Changed", isListed: true });

    expect(response.status).toBe(422);
    expect(await profileOf(me.userId)).toMatchObject({ displayName: "Was Fine", isListed: false });
  });

  it("still lets the doctor of a suspended practice save and unlist", async () => {
    const practice = await createPractice();
    const me = doctor(practice._id.toString());
    await save(me.auth, { displayName: "Unlist Me", isListed: true });
    await practice.updateOne({ status: PRACTICE_STATUS.SUSPENDED });

    const response = await save(me.auth, { displayName: "Unlist Me", isListed: false });

    expect(response.status).toBe(200);
    expect(response.body.isListed).toBe(false);
  });
});

describe("PUT /doctor-profiles/mine: validation", () => {
  const long = (n: number) => "x".repeat(n);

  it.each([
    ["no displayName", {}, "displayName"],
    ["an empty displayName", { displayName: "   " }, "displayName"],
    ["a numeric displayName", { displayName: 42 }, "displayName"],
    ["a displayName over 100", { displayName: long(101) }, "displayName"],
    ["a title over 20", { displayName: "Ok", title: long(21) }, "title"],
    ["a non-text title", { displayName: "Ok", title: ["Dr."] }, "title"],
    ["a bio over 2000", { displayName: "Ok", bio: long(2001) }, "bio"],
    ["specialities that are not a list", { displayName: "Ok", specialities: "Implants" }, "specialities"],
    ["a speciality that is not text", { displayName: "Ok", specialities: [1] }, "specialities"],
    [
      "more than 10 specialities",
      { displayName: "Ok", specialities: Array.from({ length: 11 }, (_, i) => `S${i}`) },
      "specialities",
    ],
    ["a speciality over 50", { displayName: "Ok", specialities: [long(51)] }, "specialities"],
    [
      "more than 10 languages",
      { displayName: "Ok", languages: Array.from({ length: 11 }, (_, i) => `L${i}`) },
      "languages",
    ],
    ["a language over 50", { displayName: "Ok", languages: [long(51)] }, "languages"],
    ["isListed as text", { displayName: "Ok", isListed: "true" }, "isListed"],
    ["isListed as a number", { displayName: "Ok", isListed: 1 }, "isListed"],
  ])("answers 422 naming the field for %s and writes nothing", async (_label, body, path) => {
    const me = doctor(await activePractice());

    const response = await save(me.auth, body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(path);
    expect(await profileOf(me.userId)).toBeNull();
  });

  it("accepts 10 specialities once duplicates are removed", async () => {
    const me = doctor(await activePractice());
    const ten = Array.from({ length: 10 }, (_, i) => `Spec ${i}`);

    const response = await save(me.auth, {
      displayName: "Ten Specs",
      specialities: [...ten, ...ten.map((s) => s.toUpperCase())],
    });

    expect(response.status).toBe(201);
    expect(response.body.specialities).toEqual(ten);
  });

  it("accepts the longest allowed values", async () => {
    const me = doctor(await activePractice());

    const response = await save(me.auth, {
      displayName: long(100),
      title: long(20),
      bio: long(2000),
      specialities: [long(50)],
      languages: [long(50)],
    });

    expect(response.status).toBe(201);
  });
});

describe("normaliseTags", () => {
  it("trims, drops empty entries and keeps the first spelling of each", () => {
    expect(normaliseTags([" a ", "A", "", "b", "B ", "  "])).toEqual(["a", "b"]);
  });
});
