/**
 * GET /practices/:id/email-details: the medical-histories API's service
 * route for the names a booking email shows. Only that API's service token
 * may call it, and it answers the practice's name and the doctor's name and
 * nothing else of either.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken, SERVICE_ONLY_MESSAGE } from "@nizar-repo/route-protection";
import { bearer, fakeObjectId } from "@nizar-repo/route-protection/testing";
import DoctorProfiles from "models/doctorProfiles";
import {
  app,
  as,
  BASE,
  createPractice,
  customRoleToken,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, vi } from "vitest";

vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

useTestDatabase();

const DETAILS = { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.PRACTICE_EMAIL_DETAILS };

/** The token the medical-histories API mints for this call. */
const serviceAuth = (service = "medical-histories", resources = [DETAILS]) =>
  bearer(createServiceToken(service, resources));

const detailsOf = (practiceId: unknown, query: Record<string, string> = {}, auth: string | null = serviceAuth()) => {
  const call = request(app).get(`${BASE}/practices/${practiceId}/email-details`).query(query);
  return auth ? call.set("Authorization", auth) : call;
};

const profile = (userId: string, practiceId: string, overrides: Record<string, unknown> = {}) =>
  DoctorProfiles.create({
    userId,
    practiceId,
    slug: `doctor-${unique()}`,
    displayName: "Amira Ben Salah",
    title: "Dr.",
    isListed: false,
    ...overrides,
  });

describe("who may call it", () => {
  it("lets the medical-histories API's service token in", async () => {
    const practice = await createPractice();
    expect((await detailsOf(practice._id)).status).toBe(200);
  });

  it.each(["GOD", "DOCTOR", "USER"] as const)("refuses a %s user token with 403", async (role) => {
    const practice = await createPractice();
    const response = await detailsOf(practice._id, {}, as[role](practice._id.toString()));
    expect(response.status).toBe(403);
    expect(response.body).not.toHaveProperty("practiceName");
  });

  it("refuses GOD with the service-only message: its wildcard passes the privilege check, not the service check", async () => {
    const practice = await createPractice();
    expect((await detailsOf(practice._id, {}, as.GOD())).body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("refuses an account whose custom role holds the privilege", async () => {
    const practice = await createPractice();
    expect((await detailsOf(practice._id, {}, customRoleToken([DETAILS]))).status).toBe(403);
  });

  it.each(["practices", "notifications", "auth", "patients"])(
    "refuses the %s service's token, even with the privilege",
    async (service) => {
      const practice = await createPractice();
      expect((await detailsOf(practice._id, {}, serviceAuth(service))).status).toBe(403);
    }
  );

  it("refuses the medical-histories token without the privilege", async () => {
    const practice = await createPractice();
    const other = serviceAuth("medical-histories", [
      { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.EMAIL_CONFIRMATIONS },
    ]);
    expect((await detailsOf(practice._id, {}, other)).status).toBe(403);
  });

  it("answers 401 without a token", async () => {
    const practice = await createPractice();
    expect((await detailsOf(practice._id, {}, null)).status).toBe(401);
  });
});

describe("what it answers", () => {
  it("the practice's name and the doctor's name as the public profile shows it, and nothing else", async () => {
    const practice = await createPractice({ name: "Clinique du Lac", phoneNumber: "+216 71 000 000" });
    const doctorId = fakeObjectId();
    await profile(doctorId, practice._id.toString());

    const response = await detailsOf(practice._id, { doctorId });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ practiceName: "Clinique du Lac", doctorName: "Dr. Amira Ben Salah" });
  });

  it("the display name alone when the doctor set no title", async () => {
    const practice = await createPractice();
    const doctorId = fakeObjectId();
    await profile(doctorId, practice._id.toString(), { title: undefined, displayName: "Sami Trabelsi" });
    expect((await detailsOf(practice._id, { doctorId })).body.doctorName).toBe("Sami Trabelsi");
  });

  it("no doctor's name without a doctor, without a profile, or for a profile of another practice", async () => {
    const practice = await createPractice({ name: "Here" });
    const other = await createPractice({ name: "Elsewhere" });
    const elsewhere = fakeObjectId();
    await profile(elsewhere, other._id.toString(), { displayName: "Not Here" });

    for (const query of [{}, { doctorId: fakeObjectId() }, { doctorId: elsewhere }] as Record<string, string>[]) {
      const response = await detailsOf(practice._id, query);
      expect(response.body).toEqual({ practiceName: "Here", doctorName: null });
    }
  });

  it("answers 404 for an unknown practice, and 422 for malformed ids", async () => {
    expect((await detailsOf(fakeObjectId())).status).toBe(404);
    expect((await detailsOf("not-an-id")).status).toBe(422);
    const practice = await createPractice();
    expect((await detailsOf(practice._id, { doctorId: "x" })).status).toBe(422);
  });
});
