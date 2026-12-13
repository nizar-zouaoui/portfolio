import { useContext } from "react";

import {
  ToastContext,
  ToastProvider,
} from "@nizar-repo/toast/Context/ToastContext";
import { ConfirmProvider } from "@nizar-repo/ui";
import {
  render as renderPlain,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppointmentsPage, { metadata } from "app/(app)/appointments/page";
import { afterEach, describe, expect, it, vi } from "vitest";

import MyAppointments, {
  FROM_RECORD_LABEL,
  REMOVE_CONNECTION_EXPLANATION,
  REMOVE_CONNECTION_LABEL,
  UNKNOWN_DOCTOR_LABEL,
} from ".";

// userEvent typing in a busy full run takes seconds; keep far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

/** The toasts asked for, as a list (the shell shows them; here, their words). */
const ToastWords = () => {
  const toasts = useContext(ToastContext)?.toasts ?? [];
  return (
    <ul aria-label="Toasts">
      {toasts.map((toast) => (
        <li key={toast.id}>
          {String(toast.message)}: {toast.text}
        </li>
      ))}
    </ul>
  );
};

/** The app layout holds the toasts and the confirmation dialog. */
const render = (ui: React.ReactNode) =>
  renderPlain(
    <ToastProvider>
      <ConfirmProvider>{ui}</ConfirmProvider>
      <ToastWords />
    </ToastProvider>,
  );

const toastList = () => screen.getByRole("list", { name: "Toasts" });

/** The open confirmation dialog. */
const question = (name: string) =>
  within(screen.getByRole("alertdialog", { name }));

const NOW = new Date("2026-12-01T10:00:00Z");
const VISIBLE = "65f0000000000000000000d1";
const HIDDEN = "65f0000000000000000000d2";

const appointment = (over: Record<string, unknown> = {}) => ({
  id: "65f0000000000000000000b1",
  startsAt: "2026-12-05T08:30:00.000Z",
  endsAt: "2026-12-05T09:00:00.000Z",
  status: "BOOKED",
  source: "ONLINE",
  doctorId: VISIBLE,
  acts: [{ name: "Check-up", price: 45 }],
  confirmedPrice: 45,
  paymentStatus: "PENDING",
  patientNote: null,
  cancelledBy: null,
  cancelledAt: null,
  canCancel: true,
  cancelUntil: "2026-12-04T08:30:00.000Z",
  timezone: "Africa/Tunis",
  linkedRecord: false,
  ...over,
});

const page = (items: unknown[], over: Record<string, unknown> = {}) => ({
  items,
  totalCount: items.length,
  totalPages: 1,
  currentPage: 1,
  hasNextPage: false,
  hasPreviousPage: false,
  ...over,
});

const publicDoctor = {
  doctorId: VISIBLE,
  slug: "amira-ben-salah",
  displayName: "Amira Ben Salah",
  title: "Dr.",
  specialities: [],
  languages: [],
  practice: {
    name: "Smile Street",
    slug: "smile-street",
    phoneNumber: "+216 71 000 000",
  },
};

type Route = { status?: number; body: unknown };

/** /api/bookings (pages in turn), the cancel route and the public doctor lookup. */
const serve = ({
  pages,
  cancel,
  unlink,
}: {
  pages: Route[];
  cancel?: Route;
  unlink?: Route;
}) => {
  const asked: string[] = [];
  const answers = [...pages];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      asked.push(url);
      if (url.startsWith("/api/bookings?page=")) {
        const route = answers.length > 1 ? answers.shift()! : answers[0];
        return new Response(JSON.stringify(route.body), {
          status: route.status ?? 200,
        });
      }
      if (url.endsWith("/cancel") && init?.method === "POST")
        return new Response(JSON.stringify(cancel!.body), {
          status: cancel!.status ?? 200,
        });
      if (url.endsWith("/unlink") && init?.method === "POST")
        return new Response(JSON.stringify(unlink!.body), {
          status: unlink!.status ?? 200,
        });
      if (url.startsWith("/api/v1/practices/public/doctors-by-id?")) {
        expect(init?.credentials).toBe("omit");
        return new Response(JSON.stringify([publicDoctor]), { status: 200 });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return asked;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("/appointments, My appointments", () => {
  it("has a title and a heading", () => {
    serve({ pages: [{ body: page([]) }] });
    render(<AppointmentsPage />);
    expect(metadata.title).toBe("My appointments - Dentini");
    expect(
      screen.getByRole("heading", { level: 1, name: "My appointments" }),
    ).toBeInTheDocument();
  });

  it("shows upcoming then past, with doctor, practice, time, reason with its length, status and price", async () => {
    const asked = serve({
      pages: [
        {
          body: page([
            appointment(),
            appointment({
              id: "65f0000000000000000000b2",
              startsAt: "2026-11-20T08:00:00.000Z",
              status: "COMPLETED",
              paymentStatus: "PAID",
              canCancel: false,
              cancelUntil: null,
            }),
          ]),
        },
      ],
    });

    render(<MyAppointments now={NOW} />);

    const upcoming = within(
      await screen.findByRole("region", { name: "Upcoming" }),
    );
    const card = within(
      upcoming.getByRole("article", {
        name: "Appointment with Dr. Amira Ben Salah",
      }),
    );
    expect(card.getByText("Smile Street")).toBeInTheDocument();
    expect(card.getByText("Check-up (30 minutes)")).toBeInTheDocument();
    expect(card.getByText("Sat 5 Dec 2026, 09:30")).toBeInTheDocument();
    expect(
      card.getByText("You can cancel it online until Fri 4 Dec 2026, 09:30."),
    ).toBeInTheDocument();
    expect(card.getByText("Booked")).toBeInTheDocument();
    expect(card.getAllByText("45 DT")).not.toHaveLength(0);
    expect(card.getByText("To pay at the practice")).toBeInTheDocument();
    const past = within(screen.getByRole("region", { name: "Past" }));
    expect(past.getByText("Completed")).toBeInTheDocument();
    expect(past.getByText("Paid")).toBeInTheDocument();
    expect(
      past.queryByRole("button", { name: "Cancel appointment" }),
    ).not.toBeInTheDocument();
    expect(asked).toContain(
      `/api/v1/practices/public/doctors-by-id?ids=${VISIBLE}`,
    );
  });

  it("shows the acts with the names stored on the appointment, and only those", async () => {
    // What the practice stored when the act was put on the appointment; the
    // act may have been renamed, re-priced or archived since.
    const asked = serve({
      pages: [
        {
          body: page([
            appointment({
              acts: [
                { name: "Scaling (2026 price)", price: 60 },
                { name: "Polishing", price: 15.5 },
              ],
              confirmedPrice: 75.5,
            }),
          ]),
        },
      ],
    });

    render(<MyAppointments now={NOW} />);

    const upcoming = within(
      await screen.findByRole("region", { name: "Upcoming" }),
    );
    expect(upcoming.getByText("Reason").nextElementSibling).toHaveTextContent(
      "Scaling (2026 price), Polishing (30 minutes)",
    );
    expect(upcoming.getByText("Price").nextElementSibling).toHaveTextContent(
      "75.500 DT",
    );
    // No call reads the acts as they are now.
    expect(asked.some((url) => /\/acts|booking-info/.test(url))).toBe(false);
  });

  it(`shows "${UNKNOWN_DOCTOR_LABEL}" when the doctor is no longer public`, async () => {
    serve({ pages: [{ body: page([appointment({ doctorId: HIDDEN })]) }] });

    render(<MyAppointments now={NOW} />);

    expect(
      await screen.findByRole("article", {
        name: `Appointment with ${UNKNOWN_DOCTOR_LABEL}`,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Smile Street")).not.toBeInTheDocument();
  });

  it("cancels after a confirmation, and shows who cancelled", async () => {
    serve({
      pages: [{ body: page([appointment()]) }],
      cancel: {
        body: appointment({
          status: "CANCELLED",
          cancelledBy: "PATIENT",
          canCancel: false,
          cancelUntil: null,
        }),
      },
    });
    const user = userEvent.setup();
    render(<MyAppointments now={NOW} />);

    await user.click(
      await screen.findByRole("button", { name: "Cancel appointment" }),
    );
    const confirm = question("Cancel this appointment?");
    expect(
      confirm.getByText(
        "Sat 5 Dec 2026, 09:30 with Dr. Amira Ben Salah. The time is freed for others.",
      ),
    ).toBeInTheDocument();
    await user.click(confirm.getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringMatching(/cancel$/),
      expect.anything(),
    );

    await user.click(
      screen.getByRole("button", { name: "Cancel appointment" }),
    );
    await user.click(
      question("Cancel this appointment?").getByRole("button", {
        name: "Cancel appointment",
      }),
    );

    expect(await screen.findByText("by you")).toBeInTheDocument();
    expect(toastList()).toHaveTextContent(
      "Appointment cancelled: The practice is told, and we sent you an email.",
    );
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel appointment" }),
    ).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      "/api/bookings/65f0000000000000000000b1/cancel",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("explains until when cancelling online was possible and to call the practice", async () => {
    serve({ pages: [{ body: page([appointment({ canCancel: false })]) }] });

    render(<MyAppointments now={NOW} />);

    expect(
      await screen.findByText(
        /Cancelling online was possible until Fri 4 Dec 2026, 09:30\. To cancel now, call the practice on \+216 71 000 000\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel appointment" }),
    ).not.toBeInTheDocument();
  });

  it("shows a refused cancellation (too late)", async () => {
    serve({
      pages: [{ body: page([appointment()]) }],
      cancel: {
        status: 409,
        body: {
          message: "It is too late to cancel online. Please call the practice.",
        },
      },
    });
    const user = userEvent.setup();
    render(<MyAppointments now={NOW} />);

    await user.click(
      await screen.findByRole("button", { name: "Cancel appointment" }),
    );
    await user.click(
      question("Cancel this appointment?").getByRole("button", {
        name: "Cancel appointment",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "too late to cancel online",
    );
    // The card follows: no button to press again, and the call-the-practice line.
    expect(
      screen.queryByRole("button", { name: "Cancel appointment" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/To cancel now, call the practice on \+216 71 000 000\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("shows a cancellation by the practice", async () => {
    serve({
      pages: [
        {
          body: page([
            appointment({
              status: "CANCELLED",
              cancelledBy: "PRACTICE",
              canCancel: false,
              cancelUntil: null,
            }),
          ]),
        },
      ],
    });

    render(<MyAppointments now={NOW} />);

    expect(await screen.findByText("by the practice")).toBeInTheDocument();
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
  });

  it("says there are none yet and leads to the doctor search", async () => {
    serve({ pages: [{ body: page([]) }] });

    render(<MyAppointments now={NOW} />);

    expect(
      await screen.findByText("You have no appointments yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Find a dentist" }),
    ).toHaveAttribute("href", "/doctors");
  });

  it("pages through the appointments", async () => {
    const asked = serve({
      pages: [
        {
          body: page([appointment()], {
            totalCount: 11,
            totalPages: 2,
            hasNextPage: true,
          }),
        },
        {
          body: page(
            [
              appointment({
                id: "65f0000000000000000000b3",
                startsAt: "2026-11-01T08:00:00.000Z",
                status: "COMPLETED",
                canCancel: false,
              }),
            ],
            {
              totalCount: 11,
              totalPages: 2,
              currentPage: 2,
              hasPreviousPage: true,
            },
          ),
        },
      ],
    });
    const user = userEvent.setup();
    render(<MyAppointments now={NOW} />);

    await user.click(await screen.findByRole("button", { name: "Next" }));

    await waitFor(() =>
      expect(screen.getByText("Page 2 of 2")).toBeInTheDocument(),
    );
    expect(asked.filter((url) => url.startsWith("/api/bookings?"))).toEqual([
      "/api/bookings?page=1",
      "/api/bookings?page=2",
    ]);
  });

  it("says when the appointments cannot be loaded", async () => {
    serve({
      pages: [
        {
          status: 502,
          body: {
            message: "The service could not be reached. Please try again.",
          },
        },
      ],
    });

    render(<MyAppointments now={NOW} />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Your appointments could not be loaded.");
    expect(alert).toHaveTextContent("could not be reached");
    expect(screen.queryByText("You have no appointments yet.")).not.toBeInTheDocument();
  });

  it("loads the list again with Try again", async () => {
    serve({
      pages: [
        { status: 502, body: { message: "The service could not be reached." } },
        { body: page([appointment()]) },
      ],
    });
    const user = userEvent.setup();
    render(<MyAppointments now={NOW} />);

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("region", { name: "Upcoming" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says it is loading the appointments", () => {
    serve({ pages: [{ body: page([]) }] });
    render(<MyAppointments now={NOW} />);
    expect(screen.getByText("Loading your appointments...")).toBeInTheDocument();
  });
});

describe("My appointments: the practice's record", () => {
  const RECORD_VISIT = "65f0000000000000000000c1";
  const fromRecord = appointment({
    id: RECORD_VISIT,
    startsAt: "2026-10-01T08:00:00.000Z",
    endsAt: "2026-10-01T08:30:00.000Z",
    status: "COMPLETED",
    source: "PRACTICE",
    acts: [{ name: "Filling", price: 70 }],
    confirmedPrice: 70,
    canCancel: false,
    cancelUntil: null,
    linkedRecord: true,
  });

  it(`marks the appointments from the practice's record "${FROM_RECORD_LABEL}", and only those`, async () => {
    serve({ pages: [{ body: page([appointment(), fromRecord]) }] });

    render(<MyAppointments now={NOW} />);

    const past = within(await screen.findByRole("region", { name: "Past" }));
    expect(past.getByText(FROM_RECORD_LABEL)).toBeInTheDocument();
    expect(past.getByText("Filling (30 minutes)")).toBeInTheDocument();
    expect(
      past.getByRole("button", { name: REMOVE_CONNECTION_LABEL }),
    ).toBeInTheDocument();
    expect(
      past.queryByRole("button", { name: "Cancel appointment" }),
    ).not.toBeInTheDocument();
    const upcoming = within(screen.getByRole("region", { name: "Upcoming" }));
    expect(upcoming.queryByText(FROM_RECORD_LABEL)).not.toBeInTheDocument();
    expect(
      upcoming.queryByRole("button", { name: REMOVE_CONNECTION_LABEL }),
    ).not.toBeInTheDocument();
  });

  it("removes the connection after a confirmation that says what disappears, then shows the list without the record's appointments", async () => {
    const asked = serve({
      pages: [
        { body: page([appointment(), fromRecord]) },
        { body: page([appointment()]) },
      ],
      unlink: { body: { linked: false } },
    });
    const user = userEvent.setup();
    render(<MyAppointments now={NOW} />);

    await user.click(
      await screen.findByRole("button", { name: REMOVE_CONNECTION_LABEL }),
    );
    const confirm = question("Remove the connection?");
    expect(
      confirm.getByText(REMOVE_CONNECTION_EXPLANATION),
    ).toBeInTheDocument();
    expect(REMOVE_CONNECTION_EXPLANATION).toMatch(
      /those appointments disappear from this list/,
    );
    expect(REMOVE_CONNECTION_EXPLANATION).toMatch(
      /Your own online bookings stay/,
    );
    await user.click(confirm.getByRole("button", { name: "Keep it" }));
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringMatching(/unlink$/),
      expect.anything(),
    );

    await user.click(
      screen.getByRole("button", { name: REMOVE_CONNECTION_LABEL }),
    );
    await user.click(
      question("Remove the connection?").getByRole("button", {
        name: "Remove connection",
      }),
    );

    await waitFor(() =>
      expect(screen.queryByText(FROM_RECORD_LABEL)).not.toBeInTheDocument(),
    );
    expect(toastList()).toHaveTextContent(
      "Connection removed: The appointments this practice entered are no longer listed here.",
    );
    expect(
      screen.queryByRole("region", { name: "Past" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Upcoming" }),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      `/api/bookings/${RECORD_VISIT}/unlink`,
      expect.objectContaining({ method: "POST" }),
    );
    expect(asked.filter((url) => url.startsWith("/api/bookings?"))).toEqual([
      "/api/bookings?page=1",
      "/api/bookings?page=1",
    ]);
  });

  it("shows a refused removal and keeps the appointment", async () => {
    serve({
      pages: [{ body: page([fromRecord]) }],
      unlink: { status: 404, body: { message: "Appointment not found" } },
    });
    const user = userEvent.setup();
    render(<MyAppointments now={NOW} />);

    await user.click(
      await screen.findByRole("button", { name: REMOVE_CONNECTION_LABEL }),
    );
    await user.click(
      question("Remove the connection?").getByRole("button", {
        name: "Remove connection",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Appointment not found",
    );
    expect(screen.getByText(FROM_RECORD_LABEL)).toBeInTheDocument();
  });
});
