/**
 * The practices API client for the names of a booking email: what it asks,
 * that it never throws and never answers a doubtful name, and its cache
 * (per practice and doctor, never shared across practices).
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import { httpStub } from "test/httpJsonStub";
import { describe, expect, it, vi } from "vitest";

import { cachedEmailNames, cleanName, fetchEmailNames, PRACTICES_API_TIMEOUT_MS } from "./practicesApi";

const answer = (status: number, body: unknown) => {
  httpStub.answer = { status, body };
};

describe("fetchEmailNames", () => {
  it("asks the service route for the practice and the doctor, with a short-lived token for that only", async () => {
    answer(200, { practiceName: "Clinique du Lac", doctorName: "Dr. Amira Ben Salah" });
    const practiceId = fakeObjectId();
    const doctorId = fakeObjectId();

    expect(await fetchEmailNames(practiceId, doctorId)).toEqual({
      practiceName: "Clinique du Lac",
      doctorName: "Dr. Amira Ben Salah",
    });

    const [call] = httpStub.calls;
    expect(call.url).toBe(
      `https://localhost:3000/api/v1/practices/practices/${practiceId}/email-details?doctorId=${doctorId}`
    );
    expect(call.options.timeoutMs).toBe(PRACTICES_API_TIMEOUT_MS);
    expect(PRACTICES_API_TIMEOUT_MS).toBeLessThanOrEqual(5_000);
    const payload = validateTokenSecure(call.options.headers!.Authorization) as unknown as {
      role: { name: string; accessResources: unknown[] };
      sub?: string;
      exp: number;
      iat: number;
    };
    expect(payload.role.accessResources).toEqual([
      { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.PRACTICE_EMAIL_DETAILS },
    ]);
    expect(payload.exp - payload.iat).toBe(60);
  });

  it("leaves out the doctor when the appointment has none", async () => {
    answer(200, { practiceName: "Clinique du Lac", doctorName: null });
    const practiceId = fakeObjectId();
    expect(await fetchEmailNames(practiceId)).toEqual({ practiceName: "Clinique du Lac" });
    expect(httpStub.calls[0].url).not.toContain("doctorId");
  });

  it.each([
    ["a 404", 404, { message: "Practice not found" }],
    ["a 403", 403, { message: "Only a service may call this route" }],
    ["a 502 from a gateway", 502, "<html>Bad gateway</html>"],
    ["a body without names", 200, { emailConfirmed: true }],
  ])("answers no names on %s", async (_case, status, body) => {
    answer(status, body);
    expect(await fetchEmailNames(fakeObjectId(), fakeObjectId())).toEqual({});
  });

  it("answers no names, without throwing, when the practices API cannot be reached", async () => {
    httpStub.failWith = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    expect(await fetchEmailNames(fakeObjectId(), fakeObjectId())).toEqual({});
  });
});

describe("cleanName", () => {
  it("keeps one line of text, its spaces made single, trimmed", () => {
    expect(cleanName("  Dr.   Amira\tBen Salah ")).toBe("Dr. Amira Ben Salah");
    expect(cleanName("Clinique\ndu Lac")).toBe("Clinique du Lac");
  });

  it("cuts a long name at whole characters", () => {
    expect(cleanName("é".repeat(300))).toBe("é".repeat(120));
  });

  it.each([["a bell", "Lac\u0007"], ["a line separator", "Lac x"], ["empty", "   "], ["not text", 7], ["null", null]])(
    "gives none for %s",
    (_case, value) => {
      expect(cleanName(value)).toBeUndefined();
    }
  );
});

describe("cachedEmailNames", () => {
  it("asks once per practice and doctor within a minute, and again after", async () => {
    let time = 0;
    const fetchNames = vi.fn(async (practiceId: string) => ({ practiceName: `Practice ${practiceId}` }));
    const names = cachedEmailNames(fetchNames, { now: () => time });

    await names("a", "d1");
    await names("a", "d1");
    time = 59_999;
    await names("a", "d1");
    expect(fetchNames).toHaveBeenCalledTimes(1);
    time = 60_000;
    await names("a", "d1");
    expect(fetchNames).toHaveBeenCalledTimes(2);
  });

  it("never gives one practice's names for another, nor one doctor's for another", async () => {
    const fetchNames = vi.fn(async (practiceId: string, doctorId?: string) => ({
      practiceName: `Practice ${practiceId}`,
      ...(doctorId && { doctorName: `Doctor ${doctorId}` }),
    }));
    const names = cachedEmailNames(fetchNames);

    expect(await names("a", "d1")).toEqual({ practiceName: "Practice a", doctorName: "Doctor d1" });
    expect(await names("b", "d1")).toEqual({ practiceName: "Practice b", doctorName: "Doctor d1" });
    expect(await names("a", "d2")).toEqual({ practiceName: "Practice a", doctorName: "Doctor d2" });
    expect(await names("a")).toEqual({ practiceName: "Practice a" });
    expect(await names("a", "d1")).toEqual({ practiceName: "Practice a", doctorName: "Doctor d1" });
    expect(fetchNames).toHaveBeenCalledTimes(4);
  });

  it("keeps a failed lookup as no names for the minute, so a practices API that is down is asked once", async () => {
    const fetchNames = vi.fn(async () => {
      throw new Error("down");
    });
    const names = cachedEmailNames(fetchNames);
    expect(await names("a", "d1")).toEqual({});
    expect(await names("a", "d1")).toEqual({});
    expect(fetchNames).toHaveBeenCalledTimes(1);
  });
});
