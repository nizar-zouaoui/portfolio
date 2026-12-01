import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DoctorPage from "app/(public)/doctors/[slug]/page";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BookingInfo } from "helpers/booking";
import { PublicDoctor } from "helpers/doctors";
import { findDoctor } from "helpers/doctors.server";
import { findBookingInfo } from "helpers/patientApi.server";

import BookingSection from "./BookingSection";

// userEvent typing in a busy full run takes seconds; keep far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

vi.mock("helpers/doctors.server", () => ({ findDoctor: vi.fn(), searchDoctors: vi.fn() }));
vi.mock("helpers/patientApi.server", () => ({ findBookingInfo: vi.fn() }));

const DOCTOR_ID = "65f0000000000000000000d1";
const CHECK_UP = "65f0000000000000000000a1";
const LONG = "65f0000000000000000000a2";
const NOW = new Date("2026-12-01T10:00:00Z");

const info: BookingInfo = {
  timezone: "Africa/Tunis",
  horizonDays: 10,
  acts: [
    { id: CHECK_UP, name: "Check-up", durationMinutes: 30, price: 45 },
    { id: LONG, name: "Implant consultation", durationMinutes: 60, price: 120 },
  ],
};

const doctor: PublicDoctor = {
  doctorId: DOCTOR_ID,
  slug: "amira-ben-salah",
  displayName: "Amira Ben Salah",
  title: "Dr.",
  specialities: [],
  languages: [],
  practice: { name: "Smile Street", slug: "smile-street", phoneNumber: "+216 71 000 000" },
};

/** The public slots route on the gateway: records the queries, answers `slots`. */
const serveSlots = (slots: string[] | { status: number }) => {
  const asked: URLSearchParams[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const parsed = new URL(url, "https://localhost");
    if (parsed.pathname !== `/api/v1/medical-histories/public/doctors/${DOCTOR_ID}/slots`)
      throw new Error(`unexpected ${url}`);
    expect(init?.credentials).toBe("omit");
    asked.push(parsed.searchParams);
    if (!Array.isArray(slots)) return new Response("{}", { status: slots.status });
    return new Response(JSON.stringify({ timezone: "Africa/Tunis", slots }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return asked;
};

const setSession = (signedIn: boolean) => {
  document.cookie = signedIn
    ? "__Host-AUTH_STATUS=authenticated; path=/; Secure"
    : "__Host-AUTH_STATUS=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
};

const SLOTS = ["2026-12-02T08:00:00.000Z", "2026-12-02T08:30:00.000Z", "2026-12-04T13:00:00.000Z"];

beforeEach(() => setSession(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("BookingSection", () => {
  it("offers the bookable reasons with duration and price, and no time before one is picked", () => {
    serveSlots(SLOTS);
    render(<BookingSection doctor={doctor} info={info} now={NOW} />);

    expect(screen.getByRole("heading", { name: "Book an appointment" })).toBeInTheDocument();
    const reasons = within(screen.getByRole("group", { name: "Reason for the visit" }));
    expect(reasons.getByLabelText(/Check-up \(30 minutes, price 45\)/)).not.toBeChecked();
    expect(reasons.getByLabelText(/Implant consultation \(1 hour, price 120\)/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "09:00" })).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shows a week of free times in the practice's time zone, named, grouped by day", async () => {
    const asked = serveSlots(SLOTS);
    const user = userEvent.setup();
    render(<BookingSection doctor={doctor} info={info} now={NOW} />);

    await user.click(screen.getByLabelText(/Check-up/));

    expect(await screen.findByRole("button", { name: "09:00" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "09:30" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "14:00" })).toBeInTheDocument();
    expect(screen.getByText(/Africa\/Tunis \(GMT\+1\)/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Free times on Wednesday,? 2 December/ })).toBeInTheDocument();
    expect(Object.fromEntries(asked[0])).toEqual({ actId: CHECK_UP, from: "2026-12-01", days: "7" });
  });

  it("shows the free times as the API steps them by the act, not on a grid", async () => {
    // A 45-minute act in 09:00-12:00 Tunis: 09:00, 09:45, 10:30, 11:15.
    const asked = serveSlots([
      "2026-12-02T08:00:00.000Z",
      "2026-12-02T08:45:00.000Z",
      "2026-12-02T09:30:00.000Z",
      "2026-12-02T10:15:00.000Z",
    ]);
    const user = userEvent.setup();
    render(
      <BookingSection
        doctor={doctor}
        info={{ ...info, acts: [{ id: CHECK_UP, name: "Scaling", durationMinutes: 45, price: 60 }] }}
        now={NOW}
      />
    );

    await user.click(screen.getByLabelText(/Scaling \(45 minutes, price 60\)/));

    const day = await screen.findByRole("group", { name: /Free times on Wednesday,? 2 December/ });
    expect(within(day).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "09:00",
      "09:45",
      "10:30",
      "11:15",
    ]);
    expect(Object.fromEntries(asked[0])).toMatchObject({ actId: CHECK_UP });
  });

  it("moves a week at a time within the horizon only", async () => {
    const asked = serveSlots([]);
    const user = userEvent.setup();
    render(<BookingSection doctor={doctor} info={info} now={NOW} />);
    await user.click(screen.getByLabelText(/Check-up/));
    expect(await screen.findByText(/No free time this week/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous week" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next week" }));

    // Horizon 10 days: 1 to 11 December; the second week holds the last 4 days.
    await waitFor(() => expect(asked).toHaveLength(2));
    expect(Object.fromEntries(asked[1])).toEqual({ actId: CHECK_UP, from: "2026-12-08", days: "4" });
    expect(screen.getByRole("button", { name: "Next week" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous week" })).toBeEnabled();
  });

  it("sends a signed-out visitor to log in or sign up with the choice as the return path", async () => {
    serveSlots(SLOTS);
    const user = userEvent.setup();
    render(<BookingSection doctor={doctor} info={info} now={NOW} />);
    await user.click(screen.getByLabelText(/Check-up/));
    await user.click(await screen.findByRole("button", { name: "09:30" }));

    expect(screen.getByRole("button", { name: "09:30" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/You picked/)).toHaveTextContent(/Wednesday,? 2 December 2026,? (at )?09:30/);
    const back = `/book?doctor=amira-ben-salah&act=${CHECK_UP}&at=${encodeURIComponent("2026-12-02T08:30:00.000Z")}`;
    expect(screen.getByRole("link", { name: "Log in to book" })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent(back)}`
    );
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      `/sign-up?next=${encodeURIComponent(back)}`
    );
    expect(screen.queryByRole("link", { name: "Continue to book" })).not.toBeInTheDocument();
  });

  it("lets a signed-in account continue to the confirmation step", async () => {
    setSession(true);
    serveSlots(SLOTS);
    const user = userEvent.setup();
    render(<BookingSection doctor={doctor} info={info} now={NOW} />);
    await user.click(screen.getByLabelText(/Check-up/));
    await user.click(await screen.findByRole("button", { name: "09:00" }));

    expect(await screen.findByRole("link", { name: "Continue to book" })).toHaveAttribute(
      "href",
      `/book?doctor=amira-ben-salah&act=${CHECK_UP}&at=${encodeURIComponent("2026-12-02T08:00:00.000Z")}`
    );
  });

  it("comes back to a choice carried in the address, and drops a time that is not free any more", async () => {
    serveSlots(SLOTS);
    const { unmount } = render(
      <BookingSection
        doctor={doctor}
        info={info}
        now={NOW}
        preselect={{ actId: CHECK_UP, at: "2026-12-02T08:30:00.000Z" }}
      />
    );
    expect(await screen.findByRole("button", { name: "09:30" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(/Check-up/)).toBeChecked();
    unmount();

    render(
      <BookingSection
        doctor={doctor}
        info={info}
        now={NOW}
        preselect={{ actId: CHECK_UP, at: "2026-12-03T08:00:00.000Z" }}
      />
    );
    await screen.findByRole("button", { name: "09:30" });
    await waitFor(() => expect(screen.queryByText(/You picked/)).not.toBeInTheDocument());
  });

  it("ignores a pre-selected act that is not bookable", () => {
    serveSlots(SLOTS);
    render(<BookingSection doctor={doctor} info={info} now={NOW} preselect={{ actId: "65f0000000000000000000ff" }} />);

    expect(screen.getByLabelText(/Check-up/)).not.toBeChecked();
  });

  it("says so when the free times cannot be loaded", async () => {
    serveSlots({ status: 429 });
    const user = userEvent.setup();
    render(<BookingSection doctor={doctor} info={info} now={NOW} />);

    await user.click(screen.getByLabelText(/Check-up/));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Too many requests/);
  });
});

describe("the doctor page with online booking", () => {
  it("shows the booking section when the booking information answers, with the phone still there", async () => {
    vi.mocked(findDoctor).mockResolvedValue(doctor);
    vi.mocked(findBookingInfo).mockResolvedValue(info);
    serveSlots([]);

    render(
      await DoctorPage({
        params: Promise.resolve({ slug: "amira-ben-salah" }),
        searchParams: Promise.resolve({ act: CHECK_UP, at: "not-a-time" }),
      })
    );

    expect(findBookingInfo).toHaveBeenCalledWith(DOCTOR_ID);
    expect(screen.getByRole("heading", { name: "Book an appointment" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Check-up/)).toBeChecked();
    expect(screen.getByRole("link", { name: "+216 71 000 000" })).toBeInTheDocument();
    expect(screen.queryByText(/does not take online bookings/)).not.toBeInTheDocument();
  });
});
