import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookPage from "app/(app)/book/page";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BookingInfo } from "helpers/booking";
import { PublicDoctor } from "helpers/doctors";
import { findDoctor } from "helpers/doctors.server";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";
import { findBookingInfo } from "helpers/patientApi.server";

import BookingConfirmation from "./BookingConfirmation";

// userEvent typing in a busy full run takes seconds; keep far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace }) }));
vi.mock("helpers/doctors.server", () => ({ findDoctor: vi.fn(), searchDoctors: vi.fn() }));
vi.mock("helpers/patientApi.server", () => ({ findBookingInfo: vi.fn() }));

const DOCTOR_ID = "65f0000000000000000000d1";
const ACT = "65f0000000000000000000a1";
const AT = "2026-12-02T08:30:00.000Z";
const act = { id: ACT, name: "Check-up", durationMinutes: 30, price: 45 };
const info: BookingInfo = { timezone: "Africa/Tunis", horizonDays: 60, acts: [act] };
const doctor: PublicDoctor = {
  doctorId: DOCTOR_ID,
  slug: "amira-ben-salah",
  displayName: "Amira Ben Salah",
  title: "Dr.",
  specialities: [],
  languages: [],
  practice: {
    name: "Smile Street",
    slug: "smile-street",
    street: "12 Rue de Marseille",
    city: "Tunis",
    phoneNumber: "+216 71 000 000",
  },
};
const COMPLETE = {
  email: "ann@example.com",
  username: "ann",
  fullName: "Ann Lee",
  birthDate: "1990-04-17",
  phoneNumber: "+216 71 123 456",
};
const booked = {
  id: "b1",
  startsAt: AT,
  endsAt: "2026-12-02T09:00:00.000Z",
  status: "BOOKED",
  source: "ONLINE",
  doctorId: DOCTOR_ID,
  acts: [{ name: "Check-up", price: 45 }],
  confirmedPrice: 45,
  paymentStatus: "PENDING",
  patientNote: "Tooth ache",
  cancelledBy: null,
  cancelledAt: null,
  canCancel: true,
  cancelUntil: "2026-12-01T08:30:00.000Z",
  timezone: "Africa/Tunis",
};

type Route = { status?: number; body: unknown };

/** /api/profile, /api/bookings and the public slots, as the browser sees them. */
const serve = ({ profile, booking, slots = [] }: { profile: Route; booking?: Route; slots?: string[] }) => {
  const posted: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/profile")
        return new Response(JSON.stringify(profile.body), { status: profile.status ?? 200 });
      if (url === "/api/bookings" && init?.method === "POST") {
        posted.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify(booking!.body), { status: booking!.status ?? 201 });
      }
      if (url.startsWith(`/api/v1/medical-histories/public/doctors/${DOCTOR_ID}/slots?`))
        return new Response(JSON.stringify({ timezone: "Africa/Tunis", slots }), { status: 200 });
      throw new Error(`unexpected ${url}`);
    })
  );
  return posted;
};

const renderStep = () =>
  render(<BookingConfirmation doctor={doctor} act={act} timezone="Africa/Tunis" at={AT} />);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("BookingConfirmation", () => {
  it("sends an account with an incomplete profile to complete it, with this step as the return path", async () => {
    serve({ profile: { body: { ...COMPLETE, phoneNumber: undefined } } });

    renderStep();

    const back = `/book?doctor=amira-ben-salah&act=${ACT}&at=${encodeURIComponent(AT)}`;
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(`/profile?next=${encodeURIComponent(back)}`)
    );
    expect(screen.queryByRole("button", { name: "Confirm booking" })).not.toBeInTheDocument();
  });

  it("shows doctor, practice, reason, time in the practice's zone and price, then books with the note", async () => {
    const posted = serve({ profile: { body: COMPLETE }, booking: { status: 201, body: booked } });
    const user = userEvent.setup();
    renderStep();

    expect(await screen.findByRole("heading", { name: "Confirm your booking" })).toBeInTheDocument();
    expect(screen.getByText("Dr. Amira Ben Salah")).toBeInTheDocument();
    expect(screen.getByText("Smile Street")).toBeInTheDocument();
    expect(screen.getByText("Check-up (30 minutes)")).toBeInTheDocument();
    expect(screen.getByText(/Wed 2 Dec 2026, 09:30/)).toBeInTheDocument();
    expect(screen.getByText("Africa/Tunis")).toBeInTheDocument();
    expect(screen.getByText("12 Rue de Marseille, Tunis")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose another time" })).toHaveAttribute(
      "href",
      `/doctors/amira-ben-salah?act=${ACT}&at=${encodeURIComponent(AT)}`
    );
    expect(screen.getByText(/45 DT, paid at the practice/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Note for the practice (optional)"), "  Tooth ache ");
    await user.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("heading", { name: "Your appointment is booked" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Your appointment is booked");
    expect(screen.getByText("Wed 2 Dec 2026, 09:30 (Africa/Tunis)")).toBeInTheDocument();
    expect(screen.getByText("You can cancel it online until Tue 1 Dec 2026, 09:30.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My appointments" })).toHaveAttribute("href", "/appointments");
    expect(screen.getByText(/cancel it online until/)).toBeInTheDocument();
    expect(posted).toEqual([{ doctorId: DOCTOR_ID, actId: ACT, startsAt: AT, patientNote: "Tooth ache" }]);
  });

  it("on 409 says the time is gone and offers that day's free times again", async () => {
    serve({
      profile: { body: COMPLETE },
      booking: { status: 409, body: { message: "This time is no longer available" } },
      slots: ["2026-12-02T09:00:00.000Z", "2026-12-02T09:30:00.000Z"],
    });
    const user = userEvent.setup();
    renderStep();

    await user.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText("This time is no longer available")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "10:00" }));
    expect(screen.queryByText("This time is no longer available")).not.toBeInTheDocument();
    expect(screen.getByText(/Wed 2 Dec 2026, 10:00/)).toBeInTheDocument();
    expect(window.location.search).toContain(encodeURIComponent("2026-12-02T09:00:00.000Z"));
  });

  it("sends the account to its profile when the booking route finds it incomplete", async () => {
    serve({
      profile: { body: COMPLETE },
      booking: { status: 409, body: { code: "PROFILE_INCOMPLETE", message: "Complete your profile" } },
    });
    const user = userEvent.setup();
    renderStep();

    await user.click(await screen.findByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/profile\?next=/)));
  });

  it("says when no other time is free that day", async () => {
    serve({
      profile: { body: COMPLETE },
      booking: { status: 409, body: { message: "This time is no longer available" } },
      slots: [],
    });
    const user = userEvent.setup();
    renderStep();

    await user.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This time is no longer availableNo other free time that day.");
  });

  it("says what the 404 of a booking that is not available means, in plain words", async () => {
    serve({
      profile: { body: COMPLETE },
      booking: { status: 404, body: { message: "Booking not available" } },
    });
    const user = userEvent.setup();
    renderStep();

    await user.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Online booking is not available for this dentist right now. Please call the practice."
    );
  });

  it("offers Try again when the profile cannot be checked", async () => {
    serve({ profile: { status: 503, body: { message: "The service could not be reached." } } });
    renderStep();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm booking" })).not.toBeInTheDocument();
  });

  it("shows the limit of 5 with the way to My appointments", async () => {
    serve({
      profile: { body: COMPLETE },
      booking: { status: 409, body: { message: "You already have 5 upcoming online bookings." } },
    });
    const user = userEvent.setup();
    renderStep();

    await user.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("You already have 5 upcoming online bookings.");
    expect(screen.getByRole("link", { name: "My appointments" })).toHaveAttribute("href", "/appointments");
  });
});

describe("/book", () => {
  const open = async (params: Record<string, string>) =>
    render(await BookPage({ searchParams: Promise.resolve(params) }));

  it("refuses a malformed choice without asking anything", async () => {
    await open({ doctor: "amira-ben-salah", act: "nope", at: AT });

    expect(screen.getByRole("heading", { name: "This booking link is not valid" })).toBeInTheDocument();
    expect(screen.getByText("Pick a time on a dentist's page.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
    expect(findDoctor).not.toHaveBeenCalled();
  });

  it("says the doctor is not available when it is not public any more", async () => {
    vi.mocked(findDoctor).mockResolvedValue(null);

    await open({ doctor: "amira-ben-salah", act: ACT, at: AT });

    expect(
      screen.getByRole("heading", { name: "This dentist is not available for online booking any more" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
  });

  it("sends back to the doctor page when the act is not bookable any more", async () => {
    vi.mocked(findDoctor).mockResolvedValue(doctor);
    vi.mocked(findBookingInfo).mockResolvedValue({ ...info, acts: [] });

    await open({ doctor: "amira-ben-salah", act: ACT, at: AT });

    expect(screen.getByRole("link", { name: "Back to the dentist's page" })).toHaveAttribute(
      "href",
      "/doctors/amira-ben-salah"
    );
  });

  it("shows the confirmation step for a valid choice", async () => {
    vi.mocked(findDoctor).mockResolvedValue(doctor);
    vi.mocked(findBookingInfo).mockResolvedValue(info);
    serve({ profile: { body: COMPLETE } });

    await open({ doctor: "amira-ben-salah", act: ACT, at: AT });

    expect(await screen.findByRole("button", { name: "Confirm booking" })).toBeInTheDocument();
  });
});

describe("BookingConfirmation and the email address", () => {
  it("shows what to do and the button for a new link instead of the refusal of an unconfirmed account", async () => {
    serve({
      profile: { body: COMPLETE },
      booking: { status: 403, body: { message: EMAIL_NOT_CONFIRMED_MESSAGE } },
    });
    const user = userEvent.setup();
    renderStep();

    await user.click(await screen.findByRole("button", { name: "Confirm booking" }));

    const prompt = await screen.findByRole("alert");
    expect(prompt).toHaveTextContent("Before you can book online, please confirm your email address.");
    expect(screen.getByRole("button", { name: "Send the link again" })).toBeInTheDocument();
    expect(screen.queryByText("Request refused")).not.toBeInTheDocument();
    // The choice stays: the visitor can try again once the address is confirmed.
    expect(screen.getByRole("button", { name: "Confirm booking" })).toBeInTheDocument();
  });
});
