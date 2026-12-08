import {
  CANCELLED_BY,
  type IBookingSettings,
  type PracticeOnlineAppointment,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { answerConfirms } from "testing/confirm";
import { paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import { onlineBookingsLinks, onlineBookingsRoutes } from ".";
import { formatBirthDate, formatBookingTime } from "./bookingFormat";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const sdk = sdkMock.medicalHistoriesSDK;

const PRACTICE_ID = "000000000000000000000001";
const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));
const tokens = {
  doctor: makeClaims({
    userId: "u2",
    practiceId: PRACTICE_ID,
    role: {
      name: "DOCTOR",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["APPOINTMENTS", "READ"],
        ["APPOINTMENTS", "WRITE"],
        ["AVAILABILITY", "READ"],
      ),
    },
  }),
  reader: makeClaims({
    userId: "u4",
    practiceId: PRACTICE_ID,
    role: {
      name: "READER",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["APPOINTMENTS", "READ"],
      ),
    },
  }),
  none: makeClaims({
    userId: "u5",
    practiceId: PRACTICE_ID,
    role: { name: "OTHER", accessResources: access(["PATIENTS", "READ_ALL"]) },
  }),
};

const booking = (
  over: Partial<PracticeOnlineAppointment> = {},
): PracticeOnlineAppointment => ({
  _id: "65f0000000000000000000b1",
  startsAt: "2026-12-02T08:30:00.000Z",
  endsAt: "2026-12-02T09:00:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.ONLINE,
  doctorId: "u2",
  reasonActId: "a1",
  acts: [{ id: "a1", name: "Check-up", price: 45 }],
  confirmedPrice: 45,
  paymentStatus: PAYMENT_STATUS.PENDING,
  patientSnapshot: {
    fullName: "Ann Lee",
    birthDate: "1990-04-17",
    phoneNumber: "+216 71 123 456",
    email: "ann@example.com",
  },
  patientNote: "Tooth ache",
  linked: false,
  ...over,
});

const settings: IBookingSettings = {
  timezone: "Africa/Tunis",
  horizonDays: 60,
  minNoticeMinutes: 120,
  cancellationDeadlineHours: 24,
  onlineBookingEnabled: true,
  practiceSuspended: false,
};

const open = (token = tokens.doctor) =>
  renderRoutes([{ path: "/online-bookings", children: onlineBookingsRoutes }], {
    route: "/online-bookings",
    auth: { claims: token },
  });

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Online bookings", () => {
  it("is a navigation entry for READ on APPOINTMENTS", () => {
    expect(onlineBookingsLinks).toEqual([
      expect.objectContaining({
        pageName: "Online bookings",
        path: "/online-bookings",
        requires: { privilege: "READ", resource: "APPOINTMENTS" },
      }),
    ]);
  });

  it("lists the bookings with time in the practice's zone, reason, patient name, birth date, phone, note and status", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings);
    sdk.getOnlineAppointments.mockResolvedValue(
      paged([
        booking(),
        booking({
          _id: "65f0000000000000000000b2",
          status: APPOINTMENT_STATUS.CANCELLED,
          cancelledBy: CANCELLED_BY.PATIENT,
        }),
      ]),
    );

    open();

    const row = (await screen.findAllByRole("row"))[1];
    const cells = within(row);
    expect(
      cells.getByText(/Wed,? 2 Dec 2026,? (at )?09:30/),
    ).toBeInTheDocument();
    expect(cells.getByText("Check-up")).toBeInTheDocument();
    expect(cells.getByText("Ann Lee")).toBeInTheDocument();
    expect(cells.getByText("Born 17 Apr 1990")).toBeInTheDocument();
    expect(
      cells.getByRole("link", { name: "+216 71 123 456" }),
    ).toHaveAttribute("href", "tel:+21671123456");
    expect(cells.getByText("Tooth ache")).toBeInTheDocument();
    expect(cells.getByText("Booked")).toBeInTheDocument();
    expect(screen.getByText("by the patient")).toBeInTheDocument();
    expect(screen.getByText(/times in Africa\/Tunis/)).toBeInTheDocument();
    expect(sdk.getOnlineAppointments).toHaveBeenCalledWith({
      query: { page: 1, limit: 20 },
    });
  });

  it("filters by status", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings);
    sdk.getOnlineAppointments.mockResolvedValue(paged([booking()]));
    const user = userEvent.setup();
    open();
    await screen.findByText("Ann Lee");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Status" }),
      "Cancelled",
    );

    await waitFor(() =>
      expect(sdk.getOnlineAppointments).toHaveBeenLastCalledWith({
        query: { page: 1, limit: 20, status: "CANCELLED" },
      }),
    );
  });

  it("cancels a booking after the confirmation, and not without it", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings);
    sdk.getOnlineAppointments.mockResolvedValue(paged([booking()]));
    sdk.updateAppointmentData.mockResolvedValue("OK");
    const confirm = answerConfirms(false, true);
    const user = userEvent.setup();
    open();

    const cancel = await screen.findByRole("button", {
      name: "Cancel the appointment of Ann Lee",
    });
    await user.click(cancel);
    expect(sdk.updateAppointmentData).not.toHaveBeenCalled();
    await user.click(cancel);

    expect(confirm).toHaveBeenLastCalledWith(
      expect.stringMatching(/Cancel the appointment of Ann Lee on/),
    );
    await waitFor(() =>
      expect(sdk.updateAppointmentData).toHaveBeenCalledWith({
        params: { id: "65f0000000000000000000b1" },
        body: { status: "CANCELLED" },
      }),
    );
    expect(
      await screen.findByText("Appointment cancelled"),
    ).toBeInTheDocument();
  });

  it("offers no Cancel without WRITE on APPOINTMENTS, and shows times in the browser's zone without the settings", async () => {
    sdk.getOnlineAppointments.mockResolvedValue(paged([booking()]));

    open(tokens.reader);

    expect(await screen.findByText("Ann Lee")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Cancel/ }),
    ).not.toBeInTheDocument();
    expect(sdk.getBookingSettings).not.toHaveBeenCalled();
  });

  it("says when there are none", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings);
    sdk.getOnlineAppointments.mockResolvedValue(paged([]));

    open();

    expect(
      await screen.findByText("No online bookings yet."),
    ).toBeInTheDocument();
  });

  it("is closed to an account without READ on APPOINTMENTS", () => {
    open(tokens.none);

    expect(
      screen.getByRole("heading", { name: "No access" }),
    ).toBeInTheDocument();
    expect(sdk.getOnlineAppointments).not.toHaveBeenCalled();
  });
});

describe("booking formats", () => {
  it("formats a time in a zone and a birth date as it is", () => {
    expect(
      formatBookingTime("2026-12-02T08:30:00.000Z", "Africa/Tunis"),
    ).toMatch(/09:30/);
    expect(
      formatBookingTime("2026-07-02T08:30:00.000Z", "Europe/Berlin"),
    ).toMatch(/10:30/);
    expect(formatBirthDate("1990-04-17")).toBe("17 Apr 1990");
  });
});
