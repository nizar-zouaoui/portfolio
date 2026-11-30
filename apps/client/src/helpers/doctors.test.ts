// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  doctorHref,
  doctorName,
  doctorSearchHref,
  practiceAddress,
  toDoctorSearch,
  toPublicDoctor,
} from "./doctors";
import { findDoctor, PUBLIC_API_TIMEOUT_MS, searchDoctors } from "./doctors.server";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("sdks", () => ({ createApi: vi.fn() }));

/** Every ApiSDK the server code builds: records its token and its GET calls. */
const { get, built, makeError } = vi.hoisted(() => ({
  get: vi.fn(),
  built: [] as { token?: string }[],
  makeError: { current: null as null | ((status: number) => Promise<unknown>) },
}));

vi.mock("@nizar-repo/server-sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@nizar-repo/server-sdk")>();
  class FakeApiSDK {
    baseURL = { hostname: "https://gateway.test/api", force: true };
    api = { get };
    constructor(_baseURL?: unknown, token?: string) {
      built.push({ token });
    }
  }
  // A real axios error with a status, made by the real SDK's fetch adapter.
  makeError.current = async (status: number) => {
    const api = new actual.default({ hostname: "http://gateway.test/api", force: true });
    api.api.defaults.adapter = "fetch";
    api.api.defaults.env = {
      ...api.api.defaults.env,
      fetch: async () =>
        new Response(JSON.stringify({ message: "x" }), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
    } as never;
    return api.api.get("http://gateway.test/api").catch((error: unknown) => error);
  };
  return { ...actual, default: FakeApiSDK };
});

afterEach(() => {
  get.mockReset();
  built.length = 0;
});

const apiDoctor = {
  doctorId: "65f0000000000000000000d1",
  slug: "amira-ben-salah",
  displayName: "Amira Ben Salah",
  title: "Dr.",
  specialities: ["Orthodontics"],
  languages: ["Arabic"],
  bio: "Hello",
  practice: { name: "Smile Street", slug: "smile-street", city: "Tunis", phoneNumber: "71 000 000" },
};

describe("toDoctorSearch", () => {
  it("reads city, q and page, trimmed", () => {
    expect(toDoctorSearch({ city: " Tunis ", q: " ortho ", page: "3" })).toEqual({
      city: "Tunis",
      q: "ortho",
      page: 3,
    });
  });

  it("gives empty texts and page 1 for an empty query", () => {
    expect(toDoctorSearch({})).toEqual({ city: "", q: "", page: 1 });
  });

  it.each(["0", "-2", "abc", "2.5", "10001", ""])("treats page %j as page 1", (page) => {
    expect(toDoctorSearch({ page }).page).toBe(1);
  });

  it("cuts texts to 100 characters and takes the first of repeated values", () => {
    expect(toDoctorSearch({ city: ["a", "b"], q: "y".repeat(120) })).toEqual({
      city: "a",
      q: "y".repeat(100),
      page: 1,
    });
  });
});

describe("addresses", () => {
  it("doctorSearchHref keeps only what is set and leaves out page 1", () => {
    expect(doctorSearchHref({ city: "", q: "", page: 1 })).toBe("/doctors");
    expect(doctorSearchHref({ city: "La Marsa", q: "", page: 1 })).toBe("/doctors?city=La+Marsa");
    expect(doctorSearchHref({ city: "", q: "a&b=c", page: 4 })).toBe("/doctors?q=a%26b%3Dc&page=4");
  });

  it("doctorHref encodes the slug", () => {
    expect(doctorHref("amira")).toBe("/doctors/amira");
    expect(doctorHref("a/b")).toBe("/doctors/a%2Fb");
  });

  it("doctorName puts the title before the name when there is one", () => {
    expect(doctorName({ title: "Dr.", displayName: "Amira" })).toBe("Dr. Amira");
    expect(doctorName({ displayName: "Amira" })).toBe("Amira");
  });

  it("practiceAddress joins the parts that exist", () => {
    expect(
      practiceAddress({ name: "P", slug: "p", street: "1 Rue", postalCode: "1000", city: "Tunis", country: "Tunisia" })
    ).toBe("1 Rue, 1000 Tunis, Tunisia");
    expect(practiceAddress({ name: "P", slug: "p", city: "Sfax" })).toBe("Sfax");
    expect(practiceAddress({ name: "P", slug: "p" })).toBe("");
  });
});

describe("toPublicDoctor", () => {
  it("keeps only the public fields, even when the answer has more", () => {
    const doctor = toPublicDoctor({
      ...apiDoctor,
      _id: "65f000000000000000000001",
      userId: "65f000000000000000000002",
      practiceId: "65f000000000000000000003",
      isListed: true,
      email: "doctor@example.test",
      createdAt: "2026-01-01",
      practice: { ...apiDoctor.practice, _id: "x", status: "ACTIVE", email: "practice@example.test" },
    });

    expect(doctor).toEqual(apiDoctor);
    const text = JSON.stringify(doctor);
    for (const leak of ["userId", "practiceId", "isListed", "email", "_id", "status", "createdAt", "@"])
      expect(text).not.toContain(leak);
  });

  it("keeps the doctor's account id (doctorId), the key of its free slots, and only as text", () => {
    expect(toPublicDoctor(apiDoctor).doctorId).toBe("65f0000000000000000000d1");
    expect(toPublicDoctor({ ...apiDoctor, doctorId: { $ne: null } }).doctorId).toBe("");
  });

  it("drops values that are not text", () => {
    expect(
      toPublicDoctor({ slug: "s", displayName: "D", title: { html: "<b>" }, specialities: ["A", 3], practice: {} })
    ).toEqual({
      doctorId: "",
      slug: "s",
      displayName: "D",
      specialities: ["A"],
      languages: [],
      practice: { name: "", slug: "" },
    });
  });
});

describe("searchDoctors (server)", () => {
  it("calls the public route with the filters and the page size, without any token", async () => {
    get.mockResolvedValue({
      data: { items: [apiDoctor], totalCount: 1, totalPages: 1, currentPage: 2, hasNextPage: false, hasPreviousPage: true },
    });

    const result = await searchDoctors({ city: "Tunis", q: "", page: 2 });

    expect(get).toHaveBeenCalledWith("https://gateway.test/api/v1/practices/public/doctors", {
      params: { city: "Tunis", page: 2, limit: 10 },
      timeout: PUBLIC_API_TIMEOUT_MS,
    });
    expect(built).toEqual([{ token: undefined }]);
    expect(result).toEqual({
      ok: true,
      page: {
        items: [apiDoctor],
        totalCount: 1,
        totalPages: 1,
        currentPage: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      },
    });
  });

  it("keeps only the public fields of every result", async () => {
    get.mockResolvedValue({ data: { items: [{ ...apiDoctor, userId: "secret-user" }], totalCount: 1 } });

    const result = await searchDoctors({ city: "", q: "", page: 1 });

    expect(JSON.stringify(result)).not.toContain("secret-user");
  });

  it("answers not ok when the API fails", async () => {
    get.mockRejectedValue(await makeError.current!(500));

    expect(await searchDoctors({ city: "", q: "", page: 1 })).toEqual({ ok: false });
  });
});

describe("findDoctor (server)", () => {
  it("gets the doctor by its encoded slug, without any token", async () => {
    get.mockResolvedValue({ data: apiDoctor });

    expect(await findDoctor("amira-ben-salah")).toEqual(apiDoctor);
    expect(get).toHaveBeenCalledWith(
      "https://gateway.test/api/v1/practices/public/doctors/amira-ben-salah",
      { timeout: PUBLIC_API_TIMEOUT_MS }
    );
    expect(built).toEqual([{ token: undefined }]);
  });

  it("answers null for a 404", async () => {
    get.mockRejectedValue(await makeError.current!(404));

    expect(await findDoctor("hidden")).toBeNull();
  });

  it("throws any other failure, so the page is not a false not found", async () => {
    get.mockRejectedValue(await makeError.current!(502));

    await expect(findDoctor("broken")).rejects.toBeTruthy();
  });
});
