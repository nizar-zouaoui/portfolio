import { screen, within } from "@testing-library/react";
import Api from "sdks";
import { renderWithoutRouter } from "testing/render";
import { DOCTOR_PAYLOAD, makeClaims } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AppRouter from ".";
import getChildRoutes from "./getChildRoutes";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const emptyPage = {
  items: [],
  totalCount: 0,
  totalPages: 0,
  currentPage: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

const visit = (path: string) =>
  window.history.pushState({}, "", `/dashboard${path}`);

const PRACTICE_ID = "0000000000000000000000a1";

const signedOut = { isAuthenticated: false, hasClinicAccess: false };
const waiting = { isAuthenticated: true, hasClinicAccess: false };
/** A doctor in a practice: its token carries the practiceId. */
const doctor = {
  isAuthenticated: true,
  hasClinicAccess: true,
  claims: makeClaims({ ...DOCTOR_PAYLOAD, practiceId: PRACTICE_ID }),
};
/** A doctor whose account is in no practice (the APIs answer 403 No practice). */
const doctorWithoutPractice = {
  isAuthenticated: true,
  hasClinicAccess: true,
  claims: makeClaims(DOCTOR_PAYLOAD),
};

beforeEach(() => {
  vi.mocked(Api.patientsSDK.getPatientData).mockResolvedValue(emptyPage);
  vi.mocked(Api.medicalHistoriesSDK.getActsPaginated).mockResolvedValue(
    emptyPage
  );
});

afterEach(() => {
  vi.clearAllMocks();
  window.history.pushState({}, "", "/dashboard/");
});

describe("getChildRoutes", () => {
  const paths = (
    access: Omit<Parameters<typeof getChildRoutes>[0], "hasPractice"> & {
      hasPractice?: boolean;
    }
  ) =>
    getChildRoutes({ hasPractice: true, ...access }).map(
      (route) => route.path ?? "(index)"
    );

  it("offers login and the public pages to a signed-out visitor", () => {
    expect(paths(signedOut)).toEqual(
      expect.arrayContaining(["login", "(index)", "/about-us"])
    );
    expect(paths(signedOut)).not.toContain("/patients");
  });

  it("offers the clinic pages to an account with clinic access", () => {
    expect(paths(doctor)).toEqual(
      expect.arrayContaining(["/patients", "/acts", "/about-us"])
    );
    expect(paths(doctor)).not.toContain("login");
  });

  it("offers the practice pages with the clinic pages (each page checks its own privilege)", () => {
    expect(paths(doctor)).toEqual(
      expect.arrayContaining(["/practice", "/practices"])
    );
    expect(paths(waiting)).not.toContain("/practice");
    expect(paths(signedOut)).not.toContain("/practices");
  });

  it("offers the No practice notice instead of the clinic pages to an account in no practice", () => {
    const noPractice = paths({ ...doctor, hasPractice: false });
    expect(noPractice).toEqual(expect.arrayContaining(["/patients/*", "/acts/*", "/practice"]));
    expect(noPractice).not.toContain("/patients");
    expect(noPractice).not.toContain("/acts");
  });

  it("offers no clinic page to an account waiting for access", () => {
    const waitingPaths = paths(waiting);
    expect(waitingPaths).not.toContain("/patients");
    expect(waitingPaths).not.toContain("/acts");
    expect(waitingPaths).not.toContain("login");
  });
});

describe("AppRouter", () => {
  it("sends a signed-out visitor of a clinic page to the login page", async () => {
    visit("/patients");
    renderWithoutRouter(<AppRouter />, { auth: signedOut });
    expect(await screen.findByText("Welcome back")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/dashboard/login");
  });

  it("shows the home page with a sign-in link to a signed-out visitor", async () => {
    visit("/");
    renderWithoutRouter(<AppRouter />, { auth: signedOut });
    expect(
      await screen.findByRole("link", { name: "Sign in to continue" })
    ).toBeInTheDocument();
  });

  it("shows the sidebar and the patients list to an account with access", async () => {
    visit("/patients");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    expect(await screen.findByRole("heading", { level: 1, name: "Patients" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Patients" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acts" })).toBeInTheDocument();
  });

  it("shows the acts list to an account with access", async () => {
    visit("/acts");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    expect(await screen.findByRole("heading", { level: 1, name: "Acts" })).toBeInTheDocument();
  });

  it.each([
    "/patients",
    "/patients/add",
    "/patients/0123456789abcdef01234567/medical-histories",
    "/acts",
    "/acts/edit/0123456789abcdef01234567",
  ])(
    "shows No practice on %s to a doctor in no practice and asks no clinical API",
    async (path) => {
      visit(path);
      renderWithoutRouter(<AppRouter />, { auth: doctorWithoutPractice });
      expect(
        await screen.findByRole("heading", { name: "No practice" })
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Your account is not in a practice yet/)
      ).toBeInTheDocument();
      // The sidebar is still there: only the clinical pages are replaced.
      expect(
        within(screen.getByRole("complementary", { name: "Clinic menu" })).getByRole("link", { name: "Patients" })
      ).toBeInTheDocument();
      expect(Api.patientsSDK.getPatientData).not.toHaveBeenCalled();
      expect(Api.patientsSDK.getPatientDataById).not.toHaveBeenCalled();
      expect(Api.medicalHistoriesSDK.getActsPaginated).not.toHaveBeenCalled();
      expect(Api.medicalHistoriesSDK.getActById).not.toHaveBeenCalled();
    }
  );

  it("sends a signed-in account away from the login page", async () => {
    visit("/login");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Home" })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/dashboard");
  });

  it("shows the waiting page at the home path to an account without access", async () => {
    visit("/");
    renderWithoutRouter(<AppRouter />, { auth: waiting });
    expect(
      await screen.findByRole("heading", { name: "Waiting for access" })
    ).toBeInTheDocument();
  });

  it.each(["/patients", "/acts", "/acts/add", "/patients/add", "/login"])(
    "shows the waiting page instead of %s to an account without access",
    async (path) => {
      visit(path);
      renderWithoutRouter(<AppRouter />, { auth: waiting });
      expect(
        await screen.findByRole("heading", { name: "Waiting for access" })
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe("/dashboard");
    }
  );

  it("does not request any clinic data for an account without access", async () => {
    visit("/patients");
    renderWithoutRouter(<AppRouter />, { auth: waiting });
    await screen.findByRole("heading", { name: "Waiting for access" });
    expect(Api.patientsSDK.getPatientData).not.toHaveBeenCalled();
    expect(Api.medicalHistoriesSDK.getActsPaginated).not.toHaveBeenCalled();
  });

  it("shows no sidebar to an account without access", async () => {
    visit("/");
    renderWithoutRouter(<AppRouter />, { auth: waiting });
    await screen.findByRole("heading", { name: "Waiting for access" });
    expect(screen.queryByRole("link", { name: "Patients" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Acts" })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Clinic menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open the menu" })).not.toBeInTheDocument();
  });

  it("offers Sign in in the top bar to a signed-out visitor, and no sidebar", async () => {
    visit("/");
    renderWithoutRouter(<AppRouter />, { auth: { ...signedOut, userData: null } });
    await screen.findByRole("link", { name: "Sign in to continue" });
    expect(screen.getAllByRole("link", { name: "Sign in" })[0]).toHaveAttribute("href", "/dashboard/login");
    expect(screen.queryByRole("complementary", { name: "Clinic menu" })).not.toBeInTheDocument();
  });

  it("sends an unknown address of a signed-in account to the home page", async () => {
    visit("/no-such-page");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/dashboard");
  });

  it("puts every page in the frame, with the breadcrumb of its route", async () => {
    visit("/acts");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    await screen.findByRole("heading", { level: 1, name: "Acts" });
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByText("Clinic")).toBeInTheDocument();
    expect(within(crumbs).getByText("Acts")).toHaveAttribute("aria-current", "page");
    expect(document.title).toBe("Acts - Dashboard");
  });

  it("still shows the about page to an account without access", async () => {
    visit("/about-us");
    renderWithoutRouter(<AppRouter />, { auth: waiting });
    expect(
      await screen.findByRole("heading", { name: /About/ })
    ).toBeInTheDocument();
  });
});
