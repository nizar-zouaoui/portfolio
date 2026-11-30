import { screen } from "@testing-library/react";
import Api from "sdks";
import { renderWithoutRouter } from "testing/render";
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

const signedOut = { isAuthenticated: false, hasClinicAccess: false };
const waiting = { isAuthenticated: true, hasClinicAccess: false };
const doctor = { isAuthenticated: true, hasClinicAccess: true };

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
  const paths = (access: Parameters<typeof getChildRoutes>[0]) =>
    getChildRoutes(access).map((route) => route.path ?? "(index)");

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
    expect(await screen.findByText("Welcome Back")).toBeInTheDocument();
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
    expect(await screen.findByText("Patient Directory")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Patients" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acts" })).toBeInTheDocument();
  });

  it("shows the acts list to an account with access", async () => {
    visit("/acts");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    expect(await screen.findByText("Medical Acts")).toBeInTheDocument();
  });

  it("sends a signed-in account away from the login page", async () => {
    visit("/login");
    renderWithoutRouter(<AppRouter />, { auth: doctor });
    expect(
      await screen.findByRole("heading", { name: /Welcome to/ })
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
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("still shows the about page to an account without access", async () => {
    visit("/about-us");
    renderWithoutRouter(<AppRouter />, { auth: waiting });
    expect(
      await screen.findByRole("heading", { name: /About/ })
    ).toBeInTheDocument();
  });
});
