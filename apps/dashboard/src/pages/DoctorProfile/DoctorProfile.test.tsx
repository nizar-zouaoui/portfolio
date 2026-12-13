import type { DoctorProfileJson } from "@nizar-repo/practices-types";
import { addTag } from "@nizar-repo/ui";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { type Claims, makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import { publicProfileLinks, publicProfileRoutes } from ".";
import { LISTING_EXPLANATION, publicProfileUrl } from "./profileOptions";
import { apiFieldErrors, toFormValues, toSaveBody } from "./useDoctorProfile";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const getMyDoctorProfile = sdkMock.practicesSDK.getMyDoctorProfile;
const saveMyDoctorProfile = sdkMock.practicesSDK.saveMyDoctorProfile;

const PRACTICE_ID = "000000000000000000000001";

const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));

const tokens = {
  doctor: makeClaims({
    userId: "u2",
    email: "doctor@example.com",
    practiceId: PRACTICE_ID,
    role: {
      name: "DOCTOR",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "READ"],
        ["PRACTICES", "WRITE"],
      ),
    },
  }),
  reader: makeClaims({
    userId: "u4",
    email: "reader@example.com",
    practiceId: PRACTICE_ID,
    role: {
      name: "READER",
      accessResources: access(["PATIENTS", "READ_ALL"], ["PRACTICES", "READ"]),
    },
  }),
  noPracticeAccess: makeClaims({
    userId: "u5",
    email: "old-doctor@example.com",
    practiceId: PRACTICE_ID,
    role: { name: "DOCTOR", accessResources: access(["PATIENTS", "READ_ALL"]) },
  }),
  withoutPractice: makeClaims({
    userId: "u6",
    email: "new-doctor@example.com",
    role: {
      name: "DOCTOR",
      accessResources: access(["PRACTICES", "READ"], ["PRACTICES", "WRITE"]),
    },
  }),
};

const profile = (over: Partial<DoctorProfileJson> = {}): DoctorProfileJson => ({
  _id: "p1",
  userId: "u2",
  practiceId: PRACTICE_ID,
  slug: "amira-ben-salah",
  displayName: "Amira Ben Salah",
  title: "Dr.",
  specialities: ["Orthodontics"],
  languages: ["Arabic"],
  bio: "Twenty years of practice.",
  isListed: false,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
  ...over,
});

const axiosError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

const open = (token: Claims) =>
  renderRoutes([{ path: "/public-profile", children: publicProfileRoutes }], {
    route: "/public-profile",
    auth: { claims: token },
  });

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Public profile page", () => {
  it("shows the saved profile, its public web address and the listing switch", async () => {
    getMyDoctorProfile.mockResolvedValue(profile());

    open(tokens.doctor);

    expect(
      await screen.findByRole("heading", { name: "Amira Ben Salah" }),
    ).toBeInTheDocument();
    // The form takes the saved values one render after the heading shows.
    await waitFor(() =>
      expect(screen.getByLabelText(/Display name/)).toHaveValue(
        "Amira Ben Salah",
      ),
    );
    expect(screen.getByLabelText(/^Title/)).toHaveValue("Dr.");
    expect(screen.getByLabelText("Bio")).toHaveValue(
      "Twenty years of practice.",
    );
    expect(
      screen.getByRole("button", { name: "Remove Orthodontics" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove Arabic" }),
    ).toBeInTheDocument();
    // The address is shown as text; the link to the page shows only while listed.
    expect(
      screen.getByText(
        `Public web address: ${window.location.origin}/doctors/amira-ben-salah (visible only while the profile is listed)`,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "See my public page" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "Listed in the doctor search" }),
    ).not.toBeChecked();
    expect(screen.getByText(LISTING_EXPLANATION)).toBeInTheDocument();
  });

  it("starts an empty form before the first save (404) and has no address yet", async () => {
    getMyDoctorProfile.mockRejectedValue(
      axiosError(404, { message: "Doctor profile not found" }),
    );

    open(tokens.doctor);

    expect(
      await screen.findByRole("heading", {
        name: "Create your public profile",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Display name/)).toHaveValue("");
    expect(
      screen.queryByRole("link", { name: "See my public page" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/gets its public web address when you save it/),
    ).toBeInTheDocument();
  });

  it("creates the profile with every field through PUT /doctor-profiles/mine", async () => {
    getMyDoctorProfile.mockRejectedValue(axiosError(404, {}));
    saveMyDoctorProfile.mockResolvedValue(
      profile({
        displayName: "Karim Haddad",
        slug: "karim-haddad",
        isListed: true,
      }),
    );
    const user = userEvent.setup();
    open(tokens.doctor);

    await user.type(
      await screen.findByLabelText(/Display name/),
      "  Karim Haddad ",
    );
    await user.type(screen.getByLabelText(/^Title/), "Dr.");
    // A suggestion, a typed speciality (Enter), a duplicate in another case.
    await user.click(screen.getByRole("button", { name: "Implants" }));
    await user.type(
      screen.getByLabelText("Specialities"),
      "Sleep dentistry{Enter}",
    );
    await user.type(screen.getByLabelText("Specialities"), "implants{Enter}");
    await user.type(screen.getByLabelText("Languages"), "Tamazight{Enter}");
    await user.type(screen.getByLabelText("Bio"), "Line one");
    await user.click(
      screen.getByRole("switch", { name: "Listed in the doctor search" }),
    );
    await user.click(screen.getByRole("button", { name: /Save profile/ }));

    await waitFor(() => expect(saveMyDoctorProfile).toHaveBeenCalledOnce());
    expect(saveMyDoctorProfile).toHaveBeenCalledWith({
      body: {
        displayName: "Karim Haddad",
        title: "Dr.",
        specialities: ["Implants", "Sleep dentistry"],
        languages: ["Tamazight"],
        bio: "Line one",
        isListed: true,
      },
    });
    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    // The saved, listed profile gets its address and the link to its page.
    expect(
      await screen.findByRole("link", { name: "See my public page" }),
    ).toHaveAttribute(
      "href",
      `${window.location.origin}/doctors/karim-haddad`,
    );
    expect(
      screen.getByText(
        `Public web address: ${window.location.origin}/doctors/karim-haddad`,
      ),
    ).toBeInTheDocument();
  });

  it("removes a speciality with its Remove button", async () => {
    getMyDoctorProfile.mockResolvedValue(
      profile({ specialities: ["Orthodontics", "Implants"] }),
    );
    saveMyDoctorProfile.mockResolvedValue(profile());
    const user = userEvent.setup();
    open(tokens.doctor);

    await user.click(
      await screen.findByRole("button", { name: "Remove Orthodontics" }),
    );
    await user.click(screen.getByRole("button", { name: /Save profile/ }));

    await waitFor(() => expect(saveMyDoctorProfile).toHaveBeenCalledOnce());
    expect(saveMyDoctorProfile.mock.calls[0][0].body.specialities).toEqual([
      "Implants",
    ]);
  });

  it("does not send an empty display name", async () => {
    getMyDoctorProfile.mockRejectedValue(axiosError(404, {}));
    const user = userEvent.setup();
    open(tokens.doctor);

    await user.type(await screen.findByLabelText(/Display name/), "   ");
    await user.click(screen.getByRole("button", { name: /Save profile/ }));

    expect(
      await screen.findByText("Display name is required"),
    ).toBeInTheDocument();
    expect(saveMyDoctorProfile).not.toHaveBeenCalled();
  });

  it("shows the API's validation errors on their fields", async () => {
    getMyDoctorProfile.mockResolvedValue(profile());
    saveMyDoctorProfile.mockRejectedValue(
      axiosError(422, {
        message:
          "Your practice is not active, so your profile cannot be listed in the doctor search",
        fields: [
          { path: "isListed", msg: "Your practice is not active" },
          { path: "specialities", msg: "At most 10 specialities" },
          {
            path: "displayName",
            msg: "Display name must be 1 to 100 characters",
          },
        ],
      }),
    );
    const user = userEvent.setup();
    open(tokens.doctor);

    await user.click(
      await screen.findByRole("switch", {
        name: "Listed in the doctor search",
      }),
    );
    await user.click(screen.getByRole("button", { name: /Save profile/ }));

    expect(
      await screen.findByText("Your practice is not active"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("At most 10 specialities").length,
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Display name/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("switch")).toHaveAttribute("aria-invalid", "true");
  });

  it("is read-only for a member with READ but not WRITE", async () => {
    getMyDoctorProfile.mockResolvedValue(profile());

    open(tokens.reader);

    expect(await screen.findByLabelText(/Display name/)).toBeDisabled();
    expect(screen.getByRole("switch")).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /Save profile/ }),
    ).not.toBeInTheDocument();
    for (const remove of screen.getAllByRole("button", { name: /^Remove/ }))
      expect(remove).toBeDisabled();
    expect(
      screen.queryByRole("link", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });

  it("says so and calls nothing for an account in no practice", async () => {
    open(tokens.withoutPractice);

    expect(
      await screen.findByRole("heading", { name: "No practice" }),
    ).toBeInTheDocument();
    expect(getMyDoctorProfile).not.toHaveBeenCalled();
  });

  it("shows no page and calls nothing without READ on PRACTICES", async () => {
    open(tokens.noPracticeAccess);

    expect(
      await screen.findByRole("heading", { name: "No access" }),
    ).toBeInTheDocument();
    expect(getMyDoctorProfile).not.toHaveBeenCalled();
  });

  it("says so when the profile cannot be loaded", async () => {
    getMyDoctorProfile.mockRejectedValue(
      axiosError(500, { message: "Internal Server Error" }),
    );

    open(tokens.doctor);

    expect(
      await screen.findByText("The profile could not be loaded."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Public profile" }),
    ).toBeInTheDocument();

    getMyDoctorProfile.mockResolvedValue(profile());
    await userEvent.setup().click(
      screen.getByRole("button", { name: "Try again" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Amira Ben Salah" }),
    ).toBeInTheDocument();
  });

  it("links a listed profile to its public page, and offers Cancel", async () => {
    getMyDoctorProfile.mockResolvedValue(profile({ isListed: true }));

    open(tokens.doctor);

    expect(
      await screen.findByRole("link", { name: "See my public page" }),
    ).toHaveAttribute(
      "href",
      `${window.location.origin}/doctors/amira-ben-salah`,
    );
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("is offered in the navigation as Public profile to READ on PRACTICES", () => {
    expect(publicProfileLinks).toEqual([
      expect.objectContaining({
        pageName: "Public profile",
        path: "/public-profile",
        requires: { privilege: "READ", resource: "PRACTICES" },
      }),
    ]);
  });
});

describe("public profile helpers", () => {
  it("toSaveBody trims texts and sends every field", () => {
    expect(
      toSaveBody({
        displayName: " A ",
        title: " ",
        specialities: ["X"],
        languages: [],
        bio: " b ",
        isListed: false,
      }),
    ).toEqual({
      displayName: "A",
      title: "",
      specialities: ["X"],
      languages: [],
      bio: "b",
      isListed: false,
    });
  });

  it("toFormValues fills empty values for a new profile", () => {
    expect(toFormValues()).toEqual({
      displayName: "",
      title: "",
      specialities: [],
      languages: [],
      bio: "",
      isListed: false,
    });
  });

  it("apiFieldErrors keeps only the form's fields and maps list entries to their list", () => {
    expect(
      apiFieldErrors(
        axiosError(422, {
          fields: [
            { path: "specialities[3]", msg: "Too long" },
            { path: "slug", msg: "ignored" },
            { path: "bio", msg: "Too long bio" },
          ],
        }),
      ),
    ).toEqual([
      { name: "specialities", message: "Too long" },
      { name: "bio", message: "Too long bio" },
    ]);
    expect(apiFieldErrors(new Error("network"))).toEqual([]);
  });

  it("addTag ignores empty and duplicate entries whatever their case", () => {
    expect(addTag(["Implants"], " implants ")).toEqual(["Implants"]);
    expect(addTag(["Implants"], "   ")).toEqual(["Implants"]);
    expect(addTag(["Implants"], " Orthodontics ")).toEqual([
      "Implants",
      "Orthodontics",
    ]);
  });

  it("publicProfileUrl points at the client's doctor page", () => {
    expect(publicProfileUrl("amira-ben-salah", "https://localhost:3000")).toBe(
      "https://localhost:3000/doctors/amira-ben-salah",
    );
  });
});
