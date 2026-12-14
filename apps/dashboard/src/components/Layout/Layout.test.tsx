import { useContext } from "react";
import { createMemoryRouter, Link, RouteObject, RouterProvider } from "react-router";

import type { IBookingSettings, PracticeOnlineAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_SOURCE, APPOINTMENT_STATUS, PAYMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { PRACTICE_STATUS, type PracticeJson } from "@nizar-repo/practices-types";
import { ToastContext, ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import { ConfirmProvider, PageHeader } from "@nizar-repo/ui";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthContext, type AuthContextType } from "contexts/AuthContext";
import Api from "sdks";
import { makeAuth, makeQueryClient } from "testing/render";
import { GOD_PAYLOAD, makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import RouteError from "components/RouteError";

import Layout from ".";
import { breadcrumbFor, sectionOf } from "./links";
import { usePageCrumb } from "./pageCrumb";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

afterEach(() => {
  vi.clearAllMocks();
});

const PRACTICE_ID = "0000000000000000000000a1";

const Page = ({ title = "Patients" }: { title?: string }) => (
  <>
    <PageHeader title={title} count="All the patients" actions={<button>Page action</button>} />
    <p>page content</p>
    <Link to="/slow">Slow page</Link>
    <Link to="/broken">Broken page</Link>
  </>
);

/** A page that names its record in the breadcrumb. */
const RecordPage = () => {
  usePageCrumb("Leila Trabelsi");
  return <Page title="Appointments" />;
};

/** A list that writes its query into the address (sorting, paging, a search). */
const ListingPage = () => (
  <>
    <p>listing content</p>
    <Link to="/listing?page=2">Next page</Link>
  </>
);

/** A page that raises a toast. */
const ToastPage = () => {
  const context = useContext(ToastContext);
  return (
    <button type="button" onClick={() => context?.toast({ type: "success", message: "Saved" })}>
      Toast
    </button>
  );
};

let failLoads = true;
const pageRoutes: RouteObject[] = [
  { index: true, element: <Page /> },
  { path: "/patients", element: <Page /> },
  { path: "/patients/add", element: <Page title="Add patient" /> },
  { path: "/patients/:id/medical-histories", element: <RecordPage /> },
  { path: "/patients/:id/medical-histories/:mh/appointments/add", element: <RecordPage /> },
  { path: "/toast", element: <ToastPage /> },
  { path: "/slow", loader: () => new Promise(() => {}), element: <p>slow</p> },
  {
    path: "/listing",
    // The first load answers at once; a new query never does, so the navigation stays "loading".
    loader: ({ request }) => (new URL(request.url).searchParams.has("page") ? new Promise(() => {}) : null),
    element: <ListingPage />,
  },
  {
    path: "/broken",
    loader: () => {
      if (failLoads) throw new Error("Network Error");
      return null;
    },
    element: <p>loaded at last</p>,
  },
];

/** The Layout around the test pages, in a data router, with the app's providers (no extra toast outlet). */
const renderLayout = (auth: Partial<AuthContextType> = {}, route = "/") => {
  const router = createMemoryRouter(
    [{ path: "/", element: <Layout />, children: [{ errorElement: <RouteError />, children: pageRoutes }] }],
    { initialEntries: [route] }
  );
  const queryClient = makeQueryClient();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ConfirmProvider>
          <AuthContext.Provider value={makeAuth(auth)}>
            <RouterProvider router={router} />
          </AuthContext.Provider>
        </ConfirmProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
  return { ...result, router };
};

const role = (name: string, entries: [string, string][], extra: Record<string, unknown> = {}) =>
  makeClaims({
    userId: "u",
    email: "a@b.co",
    role: { name, accessResources: entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege })) },
    ...extra,
  });

const DENTIST: [string, string][] = [
  ["PATIENTS", "READ_ALL"],
  ["APPOINTMENTS", "READ"],
  ["PRACTICES", "READ"],
  ["AVAILABILITY", "READ"],
];
const dentist = { claims: role("DOCTOR", DENTIST, { practiceId: PRACTICE_ID }) };
const admin = { claims: makeClaims({ ...GOD_PAYLOAD, practiceId: PRACTICE_ID }) };

const sidebar = () => screen.getByRole("complementary", { name: "Clinic menu" });
const groupItems = (title: string) =>
  within(within(sidebar()).getByRole("list", { name: title }))
    .getAllByRole("link")
    .map((link) => link.textContent);
const groupTitles = () =>
  within(sidebar())
    .getAllByRole("list")
    .map((list) => list.getAttribute("aria-labelledby"))
    .map((id) => document.getElementById(id ?? "")?.textContent);

describe("Layout: the frame", () => {
  it("shows the confirm-your-address bar to a signed-in account whose address is not confirmed", () => {
    renderLayout({ claims: makeClaims({ emailConfirmed: false }) });
    expect(screen.getByRole("region", { name: "Confirm your email address" })).toBeInTheDocument();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("shows no such bar once the address is confirmed", () => {
    renderLayout({ claims: makeClaims({ emailConfirmed: true }) });
    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });

  it("puts the page in main, after the top bar", () => {
    renderLayout(dentist);
    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { level: 1, name: "Patients" })).toBeInTheDocument();
    expect(screen.getAllByRole("banner").length).toBeGreaterThan(0);
  });

  it("has no About us link in the bar any more", () => {
    renderLayout(dentist);
    expect(screen.queryByRole("link", { name: "About us" })).not.toBeInTheDocument();
  });

  it("signed out: no sidebar, the brand with its tag, the theme switch and Sign in", () => {
    renderLayout({ isAuthenticated: false, hasClinicAccess: false, userData: null });
    expect(screen.queryByRole("complementary", { name: "Clinic menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Acts" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Dentini, home" })[0]).toHaveAttribute("href", "/");
    expect(screen.getByRole("group", { name: "Colour theme" })).toBeInTheDocument();
    for (const signIn of screen.getAllByRole("link", { name: "Sign in" })) expect(signIn).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: "Open the menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Collapse the menu" })).not.toBeInTheDocument();
  });

  it("waiting for access: the frame without a sidebar, with the user menu and no Sign in", () => {
    renderLayout({ isAuthenticated: true, hasClinicAccess: false, claims: makeClaims({ email: "new@example.com" }) });
    expect(screen.queryByRole("complementary", { name: "Clinic menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^doctor/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Account: doctor" })).toBeInTheDocument();
  });
});

describe("Layout: the sidebar's groups per kind of user", () => {
  it("a dentist: Clinic and Practice, in the design's order, Home marked as current", () => {
    renderLayout(dentist);
    expect(groupTitles()).toEqual(["Clinic", "Practice"]);
    expect(groupItems("Clinic")).toEqual(["Home", "Patients", "Acts", "Online bookings", "Calendar"]);
    expect(groupItems("Practice")).toEqual(["Practice", "Public profile", "Working hours", "Booking settings"]);
    expect(within(sidebar()).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar()).getByRole("link", { name: "Patients" })).not.toHaveAttribute("aria-current");
  });

  it("an administrator: Administration too, with All practices and Applications", () => {
    renderLayout(admin);
    expect(groupTitles()).toEqual(["Clinic", "Practice", "Administration"]);
    expect(groupItems("Administration")).toEqual(["All practices", "Applications"]);
    expect(within(sidebar()).getByRole("link", { name: "All practices" })).toHaveAttribute("href", "/practices");
    expect(within(sidebar()).getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/applications");
    expect(screen.queryByRole("link", { name: "Practices" })).not.toBeInTheDocument();
  });

  it("marks the section of a deeper page as current", () => {
    renderLayout(dentist, "/patients/add");
    expect(within(sidebar()).getByRole("link", { name: "Patients" })).toHaveAttribute("aria-current", "page");
  });

  it("a role with only READ_ALL on PATIENTS: the Clinic group without Online bookings and Calendar, no Practice group", () => {
    renderLayout({ claims: role("DOCTOR", [["PATIENTS", "READ_ALL"]]) });
    expect(groupTitles()).toEqual(["Clinic"]);
    expect(groupItems("Clinic")).toEqual(["Home", "Patients", "Acts"]);
  });

  it("a role with READ_ALL but not READ on PRACTICES: All practices only, in Administration", () => {
    renderLayout({ claims: role("AUDITOR", [["PATIENTS", "READ_ALL"], ["PRACTICES", "READ_ALL"]]) });
    expect(groupTitles()).toEqual(["Clinic", "Administration"]);
    expect(groupItems("Administration")).toEqual(["All practices"]);
  });

  it("Applications for a role with READ_ALL on DOCTOR_APPLICATIONS, never for a dentist", () => {
    renderLayout({ claims: role("REVIEWER", [["PATIENTS", "READ_ALL"], ["DOCTOR_APPLICATIONS", "READ_ALL"]]) });
    expect(groupItems("Administration")).toEqual(["Applications"]);
  });

  it("ignores a PRACTICES wildcard on a role that is not GOD", () => {
    renderLayout({ claims: role("DOCTOR", [["PATIENTS", "READ_ALL"], ["PRACTICES", "*"]]) });
    expect(screen.queryByRole("link", { name: "Practice" })).not.toBeInTheDocument();
  });

  it("Working hours and Booking settings need READ on AVAILABILITY", () => {
    renderLayout({ claims: role("DOCTOR", [["PATIENTS", "READ_ALL"], ["AVAILABILITY", "READ"]]) });
    expect(groupItems("Practice")).toEqual(["Working hours", "Booking settings"]);
    expect(screen.getByRole("link", { name: "Working hours" })).toHaveAttribute("href", "/working-hours");
    expect(screen.getByRole("link", { name: "Booking settings" })).toHaveAttribute("href", "/booking-settings");
  });

  it("draws each item's icon of the set", () => {
    renderLayout(dentist);
    const patients = within(sidebar()).getByRole("link", { name: "Patients" });
    expect(patients.querySelector("svg.dn-icon")).toBeInTheDocument();
  });
});

describe("Layout: the practice block and the bookings count", () => {
  const booking = (id: string, status: APPOINTMENT_STATUS, medicalHistoryId?: string): PracticeOnlineAppointment => ({
    _id: id,
    startsAt: "2026-12-16T09:00:00.000Z",
    endsAt: "2026-12-16T09:30:00.000Z",
    status,
    source: APPOINTMENT_SOURCE.ONLINE,
    acts: [],
    confirmedPrice: 40,
    paymentStatus: PAYMENT_STATUS.PENDING,
    linked: false,
    medicalHistoryId,
  });
  const page = (items: PracticeOnlineAppointment[]) => ({
    items,
    totalCount: items.length,
    totalPages: 1,
    currentPage: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  it("counts the bookings that are Booked and in no patient record, from the Online bookings page's first list", async () => {
    vi.mocked(Api.medicalHistoriesSDK.getOnlineAppointments).mockResolvedValue(
      page([
        booking("1", APPOINTMENT_STATUS.BOOKED),
        booking("2", APPOINTMENT_STATUS.BOOKED),
        booking("3", APPOINTMENT_STATUS.BOOKED, "mh1"),
        booking("4", APPOINTMENT_STATUS.CANCELLED),
      ])
    );
    renderLayout(dentist);
    const pill = await within(sidebar()).findByLabelText("2 new");
    expect(pill).toHaveTextContent("2");
    expect(within(sidebar()).getByRole("link", { name: /^Online bookings/ })).toContainElement(pill);
    expect(Api.medicalHistoriesSDK.getOnlineAppointments).toHaveBeenCalledWith({ query: { page: 1, limit: 20 } });
  });

  it("shows no pill when nothing waits, and asks nothing without the right to read appointments", async () => {
    vi.mocked(Api.medicalHistoriesSDK.getOnlineAppointments).mockResolvedValue(page([booking("3", APPOINTMENT_STATUS.BOOKED, "mh1")]));
    const { unmount } = renderLayout(dentist);
    await waitFor(() => expect(Api.medicalHistoriesSDK.getOnlineAppointments).toHaveBeenCalled());
    expect(within(sidebar()).getByRole("link", { name: "Online bookings" })).toBeInTheDocument();
    unmount();
    vi.clearAllMocks();
    renderLayout({ claims: role("DOCTOR", [["PATIENTS", "READ_ALL"]], { practiceId: PRACTICE_ID }) });
    expect(Api.medicalHistoriesSDK.getOnlineAppointments).not.toHaveBeenCalled();
  });

  it("shows the practice's name, city and time zone at the foot of the sidebar", async () => {
    const practice: PracticeJson = {
      _id: PRACTICE_ID,
      name: "Clinique Dentaire du Lac",
      slug: "clinique-dentaire-du-lac",
      status: PRACTICE_STATUS.ACTIVE,
      address: { city: "Tunis" },
    };
    const settings: IBookingSettings = {
      timezone: "Africa/Tunis",
      horizonDays: 60,
      minNoticeMinutes: 120,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: true,
      practiceSuspended: false,
    };
    vi.mocked(Api.practicesSDK.getMyPractice).mockResolvedValue(practice);
    vi.mocked(Api.medicalHistoriesSDK.getBookingSettings).mockResolvedValue(settings);
    renderLayout(dentist);
    expect(await within(sidebar()).findByText("Clinique Dentaire du Lac")).toBeInTheDocument();
    expect(await within(sidebar()).findByText("Tunis · Africa/Tunis")).toBeInTheDocument();
  });

  it("has no practice block for an account in no practice", () => {
    renderLayout({ claims: role("DOCTOR", DENTIST) });
    expect(Api.practicesSDK.getMyPractice).not.toHaveBeenCalled();
    expect(sidebar().querySelector(".dn-sidebar__practice")).toBeNull();
  });
});

describe("Layout: the rail and the drawer", () => {
  it("collapses the sidebar to the rail and back, the toggle named for what it does", async () => {
    const user = userEvent.setup();
    renderLayout(dentist);
    expect(sidebar()).not.toHaveClass("dn-sidebar--rail");
    await user.click(screen.getByRole("button", { name: "Collapse the menu" }));
    expect(sidebar()).toHaveClass("dn-sidebar--rail");
    // The rail keeps every word for screen readers.
    expect(within(sidebar()).getByRole("link", { name: "Patients" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expand the menu" }));
    expect(sidebar()).not.toHaveClass("dn-sidebar--rail");
  });

  it("opens the phone drawer from the menu button and closes it with Escape, the focus back on the button", async () => {
    const user = userEvent.setup();
    renderLayout(dentist);
    const button = screen.getByRole("button", { name: "Open the menu" });
    await user.click(button);
    expect(screen.getAllByRole("complementary", { name: "Clinic menu" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Close the menu" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Close the menu" })).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("closes the drawer when one of its links is followed", async () => {
    const user = userEvent.setup();
    const { router } = renderLayout(dentist);
    await user.click(screen.getByRole("button", { name: "Open the menu" }));
    const drawer = screen.getAllByRole("complementary", { name: "Clinic menu" })[1];
    await user.click(within(drawer).getByRole("link", { name: "Patients" }));
    expect(router.state.location.pathname).toBe("/patients");
    expect(screen.queryByRole("button", { name: "Close the menu" })).not.toBeInTheDocument();
  });

  it("has neither a toggle nor a menu button without clinic access", () => {
    renderLayout({ isAuthenticated: true, hasClinicAccess: false });
    expect(screen.queryByRole("button", { name: "Collapse the menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open the menu" })).not.toBeInTheDocument();
  });
});

describe("Layout: the breadcrumb", () => {
  const crumbs = () =>
    within(screen.getByRole("navigation", { name: "Breadcrumb" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent);

  it("is the group and the page", () => {
    renderLayout(dentist, "/patients");
    expect(crumbs()).toEqual(["Clinic", "Patients"]);
    expect(screen.getByText("Patients", { selector: ".dn-breadcrumb__current" })).toHaveAttribute("aria-current", "page");
  });

  it("adds the action of a deeper page, with the page as a link", () => {
    renderLayout(dentist, "/patients/add");
    expect(crumbs()).toEqual(["Clinic", "Patients", "Add patient"]);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Patients" })).toHaveAttribute("href", "/patients");
  });

  it("names the record the page gives (usePageCrumb), as a link on the forms under it", () => {
    renderLayout(dentist, "/patients/p1/medical-histories/m1/appointments/add");
    expect(crumbs()).toEqual(["Clinic", "Patients", "Leila Trabelsi", "New appointment"]);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Leila Trabelsi" })).toHaveAttribute(
      "href",
      "/patients/p1/medical-histories"
    );
  });

  it("is not shown without a sidebar", () => {
    renderLayout({ isAuthenticated: false, hasClinicAccess: false, userData: null }, "/patients");
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).not.toBeInTheDocument();
  });
});

describe("breadcrumbFor", () => {
  it.each([
    ["/", ["Clinic", "Home"]],
    ["/acts", ["Clinic", "Acts"]],
    ["/acts/add", ["Clinic", "Acts", "Add act"]],
    ["/acts/edit/a1", ["Clinic", "Acts", "Edit act"]],
    ["/patients/edit/p1", ["Clinic", "Patients", "Edit patient"]],
    ["/patients/p1/medical-histories", ["Clinic", "Patients", "Appointments"]],
    ["/patients/p1/medical-histories/m1/appointments/edit/x1", ["Clinic", "Patients", "Appointments", "Edit appointment"]],
    ["/online-bookings", ["Clinic", "Online bookings"]],
    ["/calendar", ["Clinic", "Calendar"]],
    ["/practice", ["Practice", "Practice"]],
    ["/public-profile", ["Practice", "Public profile"]],
    ["/working-hours", ["Practice", "Working hours"]],
    ["/booking-settings", ["Practice", "Booking settings"]],
    ["/practices", ["Administration", "All practices"]],
    ["/applications", ["Administration", "Applications"]],
    ["/applications/a1", ["Administration", "Applications", "Application"]],
    ["/about-us", []],
  ])("%s", (path, expected) => {
    expect(breadcrumbFor(path).map((item) => item.label)).toEqual(expected);
  });

  it("keeps /practice and /practices apart", () => {
    expect(sectionOf("/practice")?.key).toBe("practice");
    expect(sectionOf("/practices")?.key).toBe("allPractices");
  });
});

describe("Layout: the user menu", () => {
  it("shows the name and the role, and opens a panel with the email, Patient site, the Theme row and Sign out", async () => {
    const user = userEvent.setup();
    const logout = vi.fn();
    renderLayout({ ...admin, logout, userData: { email: "amira@example.test", username: "Amira Ben Salah" } });
    const trigger = screen.getByRole("button", { name: /^Amira Ben Salah/ });
    expect(trigger).toHaveTextContent("Administrator");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("amira@example.test")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Patient site" })).toHaveAttribute("href", `${window.location.origin}/`);
    expect(screen.getAllByRole("group", { name: "Colour theme" }).length).toBeGreaterThan(1);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledOnce();
  });

  it("calls a dentist a Dentist", () => {
    renderLayout(dentist);
    expect(screen.getByRole("button", { name: /^doctor/ })).toHaveTextContent("Dentist");
  });

  it("closes on Escape with the focus back on its button", async () => {
    const user = userEvent.setup();
    renderLayout(dentist);
    const trigger = screen.getByRole("button", { name: /^doctor/ });
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });
});

describe("Layout: loading and failures inside the frame", () => {
  it("shows the Loader in main while the next page's data loads, and the frame stays", async () => {
    const user = userEvent.setup();
    renderLayout(dentist);
    await user.click(screen.getByRole("link", { name: "Slow page" }));
    const main = screen.getByRole("main");
    expect(await within(main).findByRole("status")).toHaveTextContent("Loading");
    expect(sidebar()).toBeInTheDocument();
    expect(screen.queryByText("page content")).not.toBeInTheDocument();
  });

  it("keeps the page while only its query changes: no Loader, nothing unmounted", async () => {
    const user = userEvent.setup();
    const { router } = renderLayout(dentist, "/listing");
    expect(await screen.findByText("listing content")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Next page" }));
    await waitFor(() => expect(router.state.navigation.state).toBe("loading"));
    expect(screen.getByText("listing content")).toBeInTheDocument();
    expect(within(screen.getByRole("main")).queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows RouteError in the frame when a page's data fails, and Try again loads it again", async () => {
    const user = userEvent.setup();
    failLoads = true;
    renderLayout(dentist, "/broken");
    expect(await screen.findByRole("heading", { level: 1, name: "This page could not be loaded." })).toBeInTheDocument();
    expect(screen.getByText("Check your connection and try again.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/");
    expect(sidebar()).toBeInTheDocument();
    failLoads = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("loaded at last")).toBeInTheDocument();
  });

  it("mounts the toasts once", async () => {
    const user = userEvent.setup();
    renderLayout(dentist, "/toast");
    await user.click(screen.getByRole("button", { name: "Toast" }));
    expect(await screen.findAllByText("Saved")).toHaveLength(1);
  });
});
