import { LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import type {
  LinkBookingResult,
  PracticeOnlineAppointment,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import type { PatientMatch } from "@nizar-repo/patients-types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { answerConfirms } from "testing/confirm";
import { makePatient, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import { onlineBookingsRoutes } from ".";
import {
  CREATED_PATIENT_NOT_FOUND,
  createPatientAndLink,
  findCreatedPatient,
  linkConfirmation,
  patientFromSnapshot,
  patientPhoneFrom,
  UNVERIFIED_DETAILS_NOTE,
} from "./linking";
import { NOT_IN_RECORD } from "./OnlineBookings";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

// userEvent in a busy full run takes seconds; keep far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

const histories = sdkMock.medicalHistoriesSDK;
const patients = sdkMock.patientsSDK;

const PRACTICE_ID = "000000000000000000000001";
const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));
const linker = makeClaims({
  userId: "u2",
  practiceId: PRACTICE_ID,
  role: {
    name: "DOCTOR",
    accessResources: access(
      ["PATIENTS", "READ_ALL"],
      ["PATIENTS", "WRITE"],
      ["APPOINTMENTS", "READ"],
      ["APPOINTMENTS", "WRITE"],
      ["MEDICAL_HISTORIES", "WRITE"],
    ),
  },
});
const reader = makeClaims({
  userId: "u3",
  practiceId: PRACTICE_ID,
  role: {
    name: "READER",
    accessResources: access(["PATIENTS", "READ_ALL"], ["APPOINTMENTS", "READ"]),
  },
});

const SNAPSHOT = {
  fullName: "Ann Lee",
  birthDate: "1990-04-17",
  phoneNumber: "+216 71 123 456",
  email: "ann@example.com",
};
const BOOKING_ID = "65f0000000000000000000b1";
const HISTORY_ID = "65f0000000000000000000c1";

const booking = (
  over: Partial<PracticeOnlineAppointment> = {},
): PracticeOnlineAppointment => ({
  _id: BOOKING_ID,
  startsAt: "2026-12-02T08:30:00.000Z",
  endsAt: "2026-12-02T09:00:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.ONLINE,
  acts: [{ id: "a1", name: "Check-up", price: 45 }],
  confirmedPrice: 45,
  paymentStatus: PAYMENT_STATUS.PENDING,
  patientSnapshot: SNAPSHOT,
  linked: false,
  ...over,
});
const match = (over: Partial<PatientMatch> = {}): PatientMatch => ({
  _id: "65f0000000000000000000p1",
  fullName: "Ann Lee",
  birthDate: "1990-04-17T00:00:00.000Z",
  phoneNumber: "71123456",
  email: "ann@example.com",
  medicalHistoryId: HISTORY_ID,
  matchedFields: ["fullName", "birthDate", "phoneNumber", "email"],
  ...over,
});
/** A failed API call as axios reports it. */
const apiError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });
const duplicate = () =>
  apiError(400, {
    message: "Duplicate keys",
    fields: [{ path: "fullName", msg: "Duplicate" }],
  });
const linked = (): LinkBookingResult => ({
  medicalHistoryId: HISTORY_ID,
  linkedAt: "2026-12-02T09:00:00.000Z",
  attachedAppointments: 1,
});
const conflict = (message: string) => apiError(409, { message });

const open = (token = linker) =>
  renderRoutes(
    [
      { path: "/online-bookings", children: onlineBookingsRoutes },
      {
        path: "/patients/:id/medical-histories",
        element: <h1>Patient appointments</h1>,
      },
    ],
    { route: "/online-bookings", auth: { claims: token } },
  );

const openPanel = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(
    await screen.findByRole("button", { name: "Link Ann Lee to a patient" }),
  );
  return within(
    screen.getByRole("dialog", { name: "Link Ann Lee to a patient" }),
  );
};

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Online bookings: linking a booking to a patient", () => {
  it(`shows "${NOT_IN_RECORD}" and offers the link to an account that may link`, async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );

    open();

    expect(await screen.findByText(NOT_IN_RECORD)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Link Ann Lee to a patient" }),
    ).toBeInTheDocument();
  });

  it("offers no link to an account that may only read", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );

    open(reader);

    expect(await screen.findByText(NOT_IN_RECORD)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /to a patient/ }),
    ).not.toBeInTheDocument();
  });

  it("shows the possible matches with the matching fields marked, and links one after a confirmation naming both sides", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([
      match(),
      match({
        _id: "65f0000000000000000000p2",
        fullName: "Anne Lee",
        medicalHistoryId: "65f0000000000000000000c2",
        matchedFields: ["birthDate", "phoneNumber"],
      }),
    ]);
    histories.linkBooking.mockResolvedValue({
      ...linked(),
      linkedAt: "x",
    });
    const confirm = answerConfirms(false, true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    const matches = within(
      panel.getByRole("region", { name: "Possible matches" }),
    );
    expect(
      await matches.findByText("Matches: Name, Birth date, Phone, Email"),
    ).toBeInTheDocument();
    expect(matches.getByText("Matches: Birth date, Phone")).toBeInTheDocument();
    expect(patients.getPatientMatches).toHaveBeenCalledWith({
      query: SNAPSHOT,
    });

    await user.click(matches.getByRole("button", { name: "Link to Ann Lee" }));
    expect(histories.linkBooking).not.toHaveBeenCalled();
    await user.click(matches.getByRole("button", { name: "Link to Ann Lee" }));

    expect(confirm).toHaveBeenLastCalledWith(
      "Link the account ann@example.com, which booked as Ann Lee, born 17 Apr 1990, to the patient record Ann Lee, born 17 Apr 1990? The account will see this record's appointments.\n\nThe name, birth date and phone were entered by the person who booked and are not verified. Link only when you are sure it is the same person, for example after seeing them at the practice.",
    );
    await waitFor(() =>
      expect(histories.linkBooking).toHaveBeenCalledWith({
        params: { id: BOOKING_ID },
        body: { medicalHistoryId: HISTORY_ID },
      }),
    );
    expect(await screen.findByText("Linked to Ann Lee")).toBeInTheDocument();
  });

  it("says when the possible matches could not be loaded, and tries again", async () => {
    histories.getOnlineAppointments.mockResolvedValue(paged([booking()]));
    patients.getPatientMatches.mockRejectedValueOnce(new Error("offline"));
    const user = userEvent.setup();
    open();
    const panel = await openPanel(user);

    expect(await panel.findByRole("alert")).toHaveTextContent(
      "The possible matches could not be loaded.",
    );
    patients.getPatientMatches.mockResolvedValue([]);
    await user.click(panel.getByRole("button", { name: "Try again" }));
    expect(
      await panel.findByText(
        "No patient of the practice has the same birth date and name, or the same phone.",
      ),
    ).toBeInTheDocument();
    expect(panel.getAllByRole("button", { name: "Close" }).length).toBeGreaterThan(0);
  });

  it("shows the booking account's email and says the booking details are not verified", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([]);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);

    expect(panel.getByText("ann@example.com")).toBeInTheDocument();
    expect(panel.getByText(/^Account:/)).toHaveTextContent(
      "Account: ann@example.com",
    );
    expect(panel.getByText(UNVERIFIED_DETAILS_NOTE)).toBeInTheDocument();
    expect(UNVERIFIED_DETAILS_NOTE).toMatch(
      /entered by the person who booked and are not verified/,
    );
  });

  it("shows the refusal to link the doctor's own account", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([match()]);
    histories.linkBooking.mockRejectedValue(
      conflict("You cannot link your own account to a patient record"),
    );
    answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    await user.click(
      await panel.findByRole("button", { name: "Link to Ann Lee" }),
    );

    expect(await panel.findByRole("alert")).toHaveTextContent(
      "your own account",
    );
  });

  it("shows the server's message when the booking's account has not confirmed its email address", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([match()]);
    histories.linkBooking.mockRejectedValue(
      conflict(LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE),
    );
    answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    await user.click(
      await panel.findByRole("button", { name: "Link to Ann Lee" }),
    );

    expect(await panel.findByRole("alert")).toHaveTextContent(
      LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE,
    );
  });

  it("searches the practice's patients and links a result", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([]);
    patients.getPatientData.mockResolvedValue(
      paged([
        makePatient({
          _id: "65f0000000000000000000p9",
          fullName: "Ann Lee-Smith",
          birthDate: "1991-01-02T00:00:00.000Z",
          phoneNumber: "20111222",
          medicalHistoryId: "65f0000000000000000000c9",
          email: undefined,
        }),
      ]),
    );
    histories.linkBooking.mockResolvedValue(linked());
    const confirm = answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    expect(
      await panel.findByText(/No patient of the practice has the same/),
    ).toBeInTheDocument();
    await user.type(
      panel.getByRole("searchbox", { name: "Search the patients" }),
      "Lee-Smith",
    );
    await user.click(panel.getByRole("button", { name: "Search" }));
    const results = within(
      await panel.findByRole("list", { name: "Search results" }),
    );
    await user.click(
      results.getByRole("button", { name: "Link to Ann Lee-Smith" }),
    );

    expect(patients.getPatientData).toHaveBeenCalledWith({
      query: { keyword: "Lee-Smith", limit: 10 },
    });
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining(
        "to the patient record Ann Lee-Smith, born 2 Jan 1991?",
      ),
    );
    await waitFor(() =>
      expect(histories.linkBooking).toHaveBeenCalledWith({
        params: { id: BOOKING_ID },
        body: { medicalHistoryId: "65f0000000000000000000c9" },
      }),
    );
  });

  it("shows a refusal of the link (409) in the panel", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([match()]);
    histories.linkBooking.mockRejectedValue(
      conflict("This patient record is linked to another online account"),
    );
    answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    await user.click(
      await panel.findByRole("button", { name: "Link to Ann Lee" }),
    );

    expect(await panel.findByRole("alert")).toHaveTextContent(
      "linked to another online account",
    );
  });

  it("creates a new patient from the booking, finds it and links it", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([match({ phoneNumber: "71 123 456" })]);
    patients.addPatientData.mockResolvedValue("OK");
    histories.linkBooking.mockResolvedValue(linked());
    const confirm = answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    await panel.findByText(/No patient of the practice/);
    await user.click(
      panel.getByRole("button", {
        name: "Create a new patient from this booking",
      }),
    );

    expect(confirm).toHaveBeenCalledWith(linkConfirmation(SNAPSHOT, SNAPSHOT));
    await waitFor(() => expect(histories.linkBooking).toHaveBeenCalled());
    expect(patients.addPatientData).toHaveBeenCalledWith({
      body: {
        fullName: "Ann Lee",
        birthDate: new Date("1990-04-17"),
        phoneNumber: "71 123 456",
        email: "ann@example.com",
      },
    });
    expect(histories.linkBooking).toHaveBeenCalledWith({
      params: { id: BOOKING_ID },
      body: { medicalHistoryId: HISTORY_ID },
    });
  });

  it("after a failed link, repeating the creation does not create a second patient: the existing one is found and linked", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([
      match({ phoneNumber: "71 123 456" }),
    ]);
    patients.addPatientData
      .mockResolvedValueOnce("OK")
      .mockRejectedValueOnce(duplicate());
    histories.linkBooking
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(linked());
    answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    const create = await panel.findByRole("button", {
      name: "Create a new patient from this booking",
    });
    await user.click(create);
    expect(await panel.findByRole("alert")).toHaveTextContent("Network Error");
    expect(screen.getByText(NOT_IN_RECORD)).toBeInTheDocument();

    await user.click(create);

    await waitFor(() => expect(histories.linkBooking).toHaveBeenCalledTimes(2));
    expect(patients.addPatientData).toHaveBeenCalledTimes(2);
    expect(histories.linkBooking).toHaveBeenLastCalledWith({
      params: { id: BOOKING_ID },
      body: { medicalHistoryId: HISTORY_ID },
    });
    expect(await screen.findByText("Linked to Ann Lee")).toBeInTheDocument();
  });

  it("shows the patients API's refusal of the new patient and links nothing", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking()]),
    );
    patients.getPatientMatches.mockResolvedValue([]);
    patients.addPatientData.mockRejectedValue(
      apiError(422, {
        message: "Validation failed",
        fields: [{ path: "phoneNumber", msg: "Invalid Phone number" }],
      }),
    );
    answerConfirms(true);
    const user = userEvent.setup();
    open();

    const panel = await openPanel(user);
    await user.click(
      await panel.findByRole("button", {
        name: "Create a new patient from this booking",
      }),
    );

    expect(await panel.findByRole("alert")).toHaveTextContent(
      "Invalid Phone number",
    );
    expect(histories.linkBooking).not.toHaveBeenCalled();
  });

  it("shows a linked booking with the patient's name, leading to the patient's appointments", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking({ linked: true, medicalHistoryId: HISTORY_ID })]),
    );
    patients.getPatientData.mockResolvedValue(
      paged([
        makePatient({
          _id: "65f0000000000000000000p1",
          fullName: "Ann Lee (record)",
          birthDate: "1990-04-17T00:00:00.000Z",
          phoneNumber: "71123456",
          medicalHistoryId: HISTORY_ID,
          email: undefined,
        }),
      ]),
    );
    const user = userEvent.setup();
    open();

    const record = await screen.findByRole("link", {
      name: "Ann Lee (record)",
    });
    expect(record).toHaveAttribute(
      "href",
      "/patients/65f0000000000000000000p1/medical-histories",
    );
    expect(patients.getPatientData).toHaveBeenCalledWith({
      query: { medicalHistoryIds: HISTORY_ID, limit: 100 },
    });
    expect(screen.queryByText(NOT_IN_RECORD)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Link Ann Lee to a patient" }),
    ).not.toBeInTheDocument();
    await user.click(record);
    expect(
      await screen.findByRole("heading", { name: "Patient appointments" }),
    ).toBeInTheDocument();
  });

  it("says when a booking sits in a record whose account link was removed, and offers the link again", async () => {
    histories.getOnlineAppointments.mockResolvedValue(
      paged([booking({ linked: false, medicalHistoryId: HISTORY_ID })]),
    );
    patients.getPatientData.mockResolvedValue(paged([]));

    open();

    expect(
      await screen.findByText("The account is not linked to it."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Link Ann Lee to a patient" }),
    ).toBeInTheDocument();
  });
});

describe("linking helpers", () => {
  it("drops the country code the patients API does not take", () => {
    expect(patientPhoneFrom("+216 71 123 456")).toBe("71 123 456");
    expect(patientPhoneFrom("00216-20123456")).toBe("20123456");
    expect(patientPhoneFrom("(+216) 20 123 456")).toBe("20 123 456");
    expect(patientPhoneFrom("20 123 456")).toBe("20 123 456");
    expect(patientPhoneFrom("+33 6 12 34 56 78")).toBe("+33 6 12 34 56 78");
  });

  it("finds exactly the created patient among the matches", () => {
    const created = patientFromSnapshot(SNAPSHOT);
    expect(
      findCreatedPatient(
        [match({ phoneNumber: "71 123 456" })],
        created,
      ),
    ).toBeDefined();
    expect(
      findCreatedPatient(
        [match({ phoneNumber: "71123457" })],
        created,
      ),
    ).toBeUndefined();
    expect(
      findCreatedPatient(
        [match({ fullName: "ann lee", phoneNumber: "71 123 456" })],
        created,
      ),
    ).toBeUndefined();
  });

  it("stops without linking when the created patient cannot be found", async () => {
    const link = vi.fn();

    await expect(
      createPatientAndLink(SNAPSHOT, {
        addPatient: vi.fn().mockResolvedValue("OK"),
        findMatches: vi.fn().mockResolvedValue([]),
        link,
      }),
    ).rejects.toThrow(CREATED_PATIENT_NOT_FOUND);
    expect(link).not.toHaveBeenCalled();
  });

  it("does not hide other failures of the creation", async () => {
    const findMatches = vi.fn();

    await expect(
      createPatientAndLink(SNAPSHOT, {
        addPatient: vi.fn().mockRejectedValue(conflict("Something else")),
        findMatches,
        link: vi.fn(),
      }),
    ).rejects.toMatchObject({ response: { status: 409 } });
    expect(findMatches).not.toHaveBeenCalled();
  });
});
