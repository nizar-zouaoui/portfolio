import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import {
  localIso,
  makeAct,
  makeAppointment,
  makePatient,
  paged,
  plusMinutes,
} from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { type Claims, makeClaims } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ARCHIVED_PATIENT_NOTICE,
  STILL_LINKED_MESSAGE,
  UNLINK_CONFIRMATION,
} from "./AppointmentsList/useAppointmentsList";
import patientRoutes from "..";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
// An API error as axios reports it (generateApiMessage shows its message).
vi.mock("@nizar-repo/server-sdk", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isApiError: (error: unknown) =>
    (error as { isAxiosError?: unknown } | null)?.isAxiosError === true,
}));

const medical = vi.mocked(Api.medicalHistoriesSDK);
const patients = vi.mocked(Api.patientsSDK);

const patient = makePatient({
  _id: "p1",
  medicalHistoryId: "mh1",
  fullName: "Ann O'Brien",
});
const scaling = makeAct({ _id: "a1", name: "Scaling", price: 80 });
const filling = makeAct({ _id: "a2", name: "Filling", price: 120.5 });

const paid = makeAppointment({
  _id: "ap1",
  startsAt: localIso(2030, 3, 5, 12, 0),
  endsAt: localIso(2030, 3, 5, 12, 45),
  status: "COMPLETED",
  paymentStatus: "PAID",
  acts: [
    { _id: "x1", id: "a1", name: "Scaling", teeth: "11" },
    { _id: "x2", id: "a2", name: "Filling" },
  ],
});
const pending = makeAppointment({
  _id: "ap2",
  startsAt: localIso(2030, 4, 10, 9, 15),
  endsAt: localIso(2030, 4, 10, 9, 45),
  status: "NO_SHOW",
  paymentStatus: "PENDING",
  acts: [{ _id: "x3", id: "a1", name: "Scaling" }],
});

const STORED_START = localIso(2001, 2, 3, 8, 0);

const LIST = "/patients/p1/medical-histories";
const ADD = `${LIST}/mh1/appointments/add`;
const EDIT = `${LIST}/mh1/appointments/edit/ap1`;

const open = (path: string) =>
  renderRoutes([{ path: "/patients", children: patientRoutes }], {
    route: path,
  });

beforeEach(() => {
  patients.getPatientDataById.mockResolvedValue(patient as never);
  medical.getMedicalHistoryDataById.mockResolvedValue(
    paged([paid, pending], { totalCount: 12 }) as never,
  );
  medical.getActsPaginated.mockResolvedValue(
    paged([scaling, filling]) as never,
  );
  medical.getAppointmentDataById.mockResolvedValue(
    makeAppointment({
      _id: "ap1",
      startsAt: STORED_START,
      endsAt: plusMinutes(STORED_START, 30),
      notes: "Previous visit notes",
      confirmedPrice: 70,
      paymentStatus: "PAID",
      acts: [{ _id: "x1", id: "a2", teeth: "11" }],
    }) as never,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("AppointmentsList", () => {
  it("loads the patient and its medical history by the patient's history id", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(patients.getPatientDataById).toHaveBeenCalledWith({
      params: { id: "p1" },
    });
    expect(medical.getMedicalHistoryDataById.mock.calls[0][0].params).toEqual({
      id: "mh1",
    });
  });

  it("shows a row per appointment with its date and payment status", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("March 05, 2030")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  it("shows the start and end time of each appointment", async () => {
    open(LIST);
    await screen.findByRole("table");
    const row = screen.getByText("March 05, 2030").closest("tr")!;
    expect(row).toHaveTextContent("Tuesday, 12:00 to 12:45");
    const other = screen.getByText("April 10, 2030").closest("tr")!;
    expect(other).toHaveTextContent("Wednesday, 09:15 to 09:45");
  });

  it("shows the status of each appointment", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(
      screen.getByRole("columnheader", { name: "Status" }),
    ).toBeInTheDocument();
    const row = screen.getByText("March 05, 2030").closest("tr")!;
    expect(within(row).getByText("Completed")).toBeInTheDocument();
    const other = screen.getByText("April 10, 2030").closest("tr")!;
    expect(within(other).getByText("No-show")).toBeInTheDocument();
  });

  it("asks for the appointments newest first by start", async () => {
    const { router } = open(LIST);
    await screen.findByRole("table");
    await waitFor(() =>
      expect(router.state.location.search).toContain("sort-field=startsAt"),
    );
  });

  it("shows the acts of an appointment with their teeth", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(screen.getByText("Tooth 11")).toBeInTheDocument();
    expect(screen.getByText("Filling")).toBeInTheDocument();
  });

  it("shows the real total of appointments, and no statistics cards", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(screen.getByText(/· 12 appointments$/)).toBeInTheDocument();
    expect(screen.queryByText("Total Appointments")).not.toBeInTheDocument();
    expect(screen.queryByText(/on this page/)).not.toBeInTheDocument();
  });

  it("links each row to its edit page", async () => {
    open(LIST);
    await screen.findByRole("table");
    const row = screen.getByText("March 05, 2030").closest("tr")!;
    expect(within(row).getByRole("link", { name: /Edit/ })).toHaveAttribute(
      "href",
      `${LIST}/mh1/appointments/edit/ap1`,
    );
  });
});

describe("AppointmentsList delete", () => {
  const deleteButton = (date: string) =>
    within(screen.getByText(date).closest("tr")!).getByRole("button", {
      name: /Delete/,
    });

  it("asks for confirmation naming the appointment date and time", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open(LIST);
    await screen.findByRole("table");
    await userEvent.click(deleteButton("March 05, 2030"));
    expect(confirm).toHaveBeenCalledWith(
      "Delete appointment of March 05, 2030 at 12:00? This cannot be undone.",
    );
  });

  it("does not delete when the user cancels", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    open(LIST);
    await screen.findByRole("table");
    await userEvent.click(deleteButton("March 05, 2030"));
    expect(medical.deleteAppointmentData).not.toHaveBeenCalled();
  });

  it("deletes the appointment once confirmed", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    medical.deleteAppointmentData.mockResolvedValue("deleted" as never);
    open(LIST);
    await screen.findByRole("table");
    await userEvent.click(deleteButton("April 10, 2030"));
    await waitFor(() =>
      expect(medical.deleteAppointmentData).toHaveBeenCalledWith({
        params: { id: "ap2" },
      }),
    );
    expect(
      await screen.findByText("Successfully deleted the appointment"),
    ).toBeInTheDocument();
  });

  it("reloads the list after a delete and stays on the page", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    medical.deleteAppointmentData.mockResolvedValue("deleted" as never);
    const { router } = open(LIST);
    await screen.findByRole("table");
    const before = medical.getMedicalHistoryDataById.mock.calls.length;
    medical.getMedicalHistoryDataById.mockResolvedValue(
      paged([paid], { totalCount: 11 }) as never,
    );

    await userEvent.click(deleteButton("April 10, 2030"));

    await waitFor(() =>
      expect(screen.queryByText("April 10, 2030")).not.toBeInTheDocument(),
    );
    expect(medical.getMedicalHistoryDataById.mock.calls.length).toBeGreaterThan(
      before,
    );
    expect(router.state.location.pathname).toBe(LIST);
    expect(screen.getByText(/· 11 appointments$/)).toBeInTheDocument();
  });

  it("shows an error toast and keeps the row when the delete fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    medical.deleteAppointmentData.mockRejectedValue(new Error("boom"));
    open(LIST);
    await screen.findByRole("table");
    await userEvent.click(deleteButton("April 10, 2030"));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("April 10, 2030")).toBeInTheDocument();
  });
});

describe("AppointmentsList delete of a live online booking", () => {
  it("shows the server's message (cancel it first) and keeps the row", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const message =
      "This online booking is still booked. Cancel it first, so the patient is told; it can be deleted once cancelled.";
    medical.deleteAppointmentData.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 409"), {
        isAxiosError: true,
        response: { status: 409, data: { message } },
      }),
    );
    open(LIST);
    await screen.findByRole("table");
    await userEvent.click(
      within(screen.getByText("April 10, 2030").closest("tr")!).getByRole(
        "button",
        { name: /Delete/ },
      ),
    );
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("April 10, 2030")).toBeInTheDocument();
  });
});

describe("AddAppointment", () => {
  it("loads up to 100 acts so each of them can be picked", async () => {
    open(ADD);
    await screen.findByRole("heading", { level: 1, name: "New appointment" });
    expect(medical.getActsPaginated).toHaveBeenCalledWith({
      query: { limit: 100 },
    });
  });

  it("creates the appointment with a single act id, a total, the times and a status", async () => {
    medical.addAppointmentData.mockResolvedValue("created" as never);
    const user = userEvent.setup();
    open(ADD);
    await screen.findByRole("heading", { level: 1, name: "New appointment" });

    await user.click(
      screen.getByRole("button", { name: "Add Medical Procedure" }),
    );
    const select = screen.getByRole("combobox", { name: "Medical Act 1" });
    await user.selectOptions(
      select,
      within(select).getByRole("option", { name: /^Filling/ }),
    );
    await user.type(screen.getByLabelText("Affected Teeth 1"), "24");
    await user.type(
      screen.getByLabelText(/Appointment Notes/),
      "Filling on 24",
    );
    await user.click(screen.getByRole("radio", { name: "Pending" }));
    await user.click(
      screen.getByRole("button", { name: "Schedule Appointment" }),
    );

    await waitFor(() =>
      expect(medical.addAppointmentData).toHaveBeenCalledOnce(),
    );
    const { body, params } = medical.addAppointmentData.mock.calls[0][0];
    expect(params).toEqual({ medicalHistoryId: "mh1" });
    expect(body.acts).toEqual([{ id: "a2", teeth: "24" }]);
    expect(body.confirmedPrice).toBe(120.5);
    expect(body.paymentStatus).toBe("PENDING");
    expect(body.startsAt).toBeInstanceOf(Date);
    expect(body.endsAt).toBeInstanceOf(Date);
    expect(
      new Date(body.endsAt!).getTime() - new Date(body.startsAt).getTime(),
    ).toBe(30 * 60 * 1000);
    expect(body.status).toBe("BOOKED");
    expect(body).not.toHaveProperty("source");
    expect(
      await screen.findByText("Successfully added the appointment"),
    ).toBeInTheDocument();
  });

  it("shows an error toast when the API refuses", async () => {
    medical.addAppointmentData.mockRejectedValue(new Error("422"));
    const user = userEvent.setup();
    open(ADD);
    await screen.findByRole("heading", { level: 1, name: "New appointment" });
    await user.click(
      screen.getByRole("button", { name: "Add Medical Procedure" }),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Medical Act 1" }),
      "a1",
    );
    await user.type(
      screen.getByLabelText(/Appointment Notes/),
      "Cleaning today",
    );
    await user.click(screen.getByRole("radio", { name: "Paid" }));
    await user.click(
      screen.getByRole("button", { name: "Schedule Appointment" }),
    );
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });
});

describe("EditAppointment", () => {
  const openEdit = async () => {
    open(EDIT);
    await screen.findByRole("heading", { level: 1, name: "Edit appointment" });
  };

  it("loads the appointment and the acts", async () => {
    await openEdit();
    expect(medical.getAppointmentDataById).toHaveBeenCalledWith({
      params: { id: "ap1" },
    });
    expect(medical.getActsPaginated).toHaveBeenCalledWith({
      query: { limit: 100 },
    });
  });

  it("shows the stored values, with the act selected", async () => {
    await openEdit();
    expect(screen.getByLabelText(/Appointment Start/)).toHaveValue(
      "2001-02-03T08:00",
    );
    expect(screen.getByRole("combobox", { name: /Duration/ })).toHaveValue(
      "30",
    );
    expect(screen.getByLabelText(/Total Cost/)).toHaveValue(70);
    expect(screen.getByRole("combobox", { name: "Medical Act 1" })).toHaveValue(
      "a2",
    );
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
  });

  it("sends only what changed, with the start and end as Dates when the start changed", async () => {
    medical.updateAppointmentData.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.clear(screen.getByLabelText(/Appointment Start/));
    await user.type(
      screen.getByLabelText(/Appointment Start/),
      "2999-01-01T10:00",
    );
    await user.click(
      screen.getByRole("button", { name: "Update Appointment" }),
    );
    await waitFor(() =>
      expect(medical.updateAppointmentData).toHaveBeenCalledOnce(),
    );
    const { body, params } = medical.updateAppointmentData.mock.calls[0][0];
    expect(params).toEqual({ id: "ap1" });
    expect(Object.keys(body).sort()).toEqual(["endsAt", "startsAt"]);
    expect(body.startsAt).toEqual(new Date(2999, 0, 1, 10, 0));
    expect(body.endsAt).toEqual(new Date(2999, 0, 1, 10, 30));
    expect(
      await screen.findByText("Successfully updated the appointment"),
    ).toBeInTheDocument();
  });

  it("sends only the status when only the status changed", async () => {
    medical.updateAppointmentData.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.selectOptions(
      screen.getByRole("combobox", { name: /^Status/ }),
      "Cancelled",
    );
    await user.click(
      screen.getByRole("button", { name: "Update Appointment" }),
    );
    await waitFor(() =>
      expect(medical.updateAppointmentData).toHaveBeenCalledOnce(),
    );
    expect(medical.updateAppointmentData.mock.calls[0][0].body).toEqual({
      status: "CANCELLED",
    });
  });

  it("sends no times when only the notes changed", async () => {
    medical.updateAppointmentData.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.type(screen.getByLabelText(/Appointment Notes/), "!");
    await user.click(
      screen.getByRole("button", { name: "Update Appointment" }),
    );
    await waitFor(() =>
      expect(medical.updateAppointmentData).toHaveBeenCalledOnce(),
    );
    expect(medical.updateAppointmentData.mock.calls[0][0].body).toEqual({
      notes: "Previous visit notes!",
    });
  });
});

describe("AppointmentsList account link", () => {
  const withWrite = makeClaims({
    userId: "u2",
    practiceId: "000000000000000000000001",
    role: {
      name: "DOCTOR",
      accessResources: [
        { resource: "PATIENTS", accessPrivilege: "READ_ALL" },
        { resource: "MEDICAL_HISTORIES", accessPrivilege: "WRITE" },
      ],
    },
  });
  const readOnly = makeClaims({
    userId: "u3",
    practiceId: "000000000000000000000001",
    role: {
      name: "READER",
      accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }],
    },
  });
  const openAs = (token: Claims) =>
    renderRoutes([{ path: "/patients", children: patientRoutes }], {
      route: LIST,
      auth: { claims: token },
    });
  const linked = () =>
    medical.getMedicalHistoryDataById.mockResolvedValue({
      ...paged([paid]),
      link: {
        linkedAt: "2026-11-30T10:00:00.000Z",
        accountEmail: "ann@example.com",
        linkedByEmail: "doctor@example.com",
      },
    } as never);

  it("says nothing about a link when the record is not linked", async () => {
    medical.getMedicalHistoryDataById.mockResolvedValue({
      ...paged([paid]),
      link: null,
    } as never);
    openAs(withWrite);
    await screen.findByRole("table");

    expect(
      screen.queryByText("Linked to an online account"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Unlink" }),
    ).not.toBeInTheDocument();
  });

  it("shows a linked record, and Unlink only to an account that may change medical histories", async () => {
    linked();
    openAs(readOnly);

    expect(
      await screen.findByText("Linked to an online account"),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Account:/)).toHaveTextContent(
      "Account: ann@example.com · linked by doctor@example.com on November 30, 2026",
    );
    expect(
      screen.queryByRole("button", { name: "Unlink" }),
    ).not.toBeInTheDocument();
  });

  it("says so when the record was linked again meanwhile", async () => {
    linked();
    medical.unlinkMedicalHistory.mockResolvedValue({ linked: true } as never);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    openAs(withWrite);

    await user.click(await screen.findByRole("button", { name: "Unlink" }));

    expect(await screen.findByText(STILL_LINKED_MESSAGE)).toBeInTheDocument();
  });

  it("unlinks after the confirmation, and not without it, then reloads the page", async () => {
    linked();
    medical.unlinkMedicalHistory.mockResolvedValue({ linked: false } as never);
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const user = userEvent.setup();
    openAs(withWrite);

    const unlink = await screen.findByRole("button", { name: "Unlink" });
    await user.click(unlink);
    expect(medical.unlinkMedicalHistory).not.toHaveBeenCalled();
    medical.getMedicalHistoryDataById.mockResolvedValue({
      ...paged([paid]),
      link: null,
    } as never);
    await user.click(unlink);

    expect(confirm).toHaveBeenLastCalledWith(UNLINK_CONFIRMATION);
    expect(UNLINK_CONFIRMATION).toMatch(
      /no longer see the appointments the practice entered/,
    );
    await waitFor(() =>
      expect(medical.unlinkMedicalHistory).toHaveBeenCalledWith({
        params: { id: "mh1" },
      }),
    );
    expect(
      await screen.findByText("The online account is no longer linked"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByText("Linked to an online account"),
      ).not.toBeInTheDocument(),
    );
  });
});

describe("stored act names and prices (build step 6b)", () => {
  it("lists each act with the name and price stored on the appointment", async () => {
    medical.getMedicalHistoryDataById.mockResolvedValue(
      paged([
        makeAppointment({
          _id: "ap9",
          startsAt: localIso(2030, 6, 1, 9, 0),
          endsAt: localIso(2030, 6, 1, 9, 30),
          acts: [
            {
              _id: "a1",
              id: "a1",
              name: "Scaling (old name)",
              price: 70,
              archived: true,
            },
            { id: "gone" },
          ],
        }),
      ]) as never,
    );
    open(LIST);
    await screen.findByRole("table");
    const row = screen.getByText("June 01, 2030").closest("tr")!;
    expect(within(row).getByText("Scaling (old name)")).toBeInTheDocument();
    expect(within(row).getByText("$70.00")).toBeInTheDocument();
    expect(
      within(row).getByText("Act no longer available"),
    ).toBeInTheDocument();
  });
});

describe("an archived patient's appointments page", () => {
  const archivedPatient = { ...patient, archived: true };
  const withWrite = makeClaims({
    userId: "u2",
    practiceId: "000000000000000000000001",
    role: {
      name: "DOCTOR",
      accessResources: [
        { resource: "PATIENTS", accessPrivilege: "READ_ALL" },
        { resource: "PATIENTS", accessPrivilege: "WRITE" },
        { resource: "MEDICAL_HISTORIES", accessPrivilege: "WRITE" },
      ],
    },
  });
  const openAs = (token: Claims) =>
    renderRoutes([{ path: "/patients", children: patientRoutes }], {
      route: LIST,
      auth: { claims: token },
    });

  beforeEach(() => {
    patients.getPatientDataById.mockResolvedValue(archivedPatient as never);
    medical.getMedicalHistoryDataById.mockResolvedValue({
      ...paged([paid]),
      link: {
        linkedAt: "2026-11-30T10:00:00.000Z",
        accountEmail: "ann@example.com",
        linkedByEmail: "doctor@example.com",
      },
    } as never);
  });

  it("stays reachable, says the patient is archived, and keeps the link information and Unlink", async () => {
    openAs(withWrite);

    const notice = await screen.findByRole("status", {
      name: "Archived patient",
    });
    expect(notice).toHaveTextContent(ARCHIVED_PATIENT_NOTICE);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Linked to an online account")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unlink" })).toBeInTheDocument();
  });

  it("unlinks an archived patient's record after the confirmation", async () => {
    medical.unlinkMedicalHistory.mockResolvedValue({ linked: false } as never);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    openAs(withWrite);

    await user.click(await screen.findByRole("button", { name: "Unlink" }));

    expect(confirm).toHaveBeenCalledWith(UNLINK_CONFIRMATION);
    await waitFor(() =>
      expect(medical.unlinkMedicalHistory).toHaveBeenCalledWith({
        params: { id: "mh1" },
      }),
    );
  });

  it("restores the patient from the page and reloads it", async () => {
    // The patient reads as restored only once Restore was sent: a reload of
    // the page before the click (which can happen) still shows the notice.
    patients.restorePatient.mockImplementation((async () => {
      patients.getPatientDataById.mockResolvedValue({
        ...patient,
        archived: false,
      } as never);
      return "OK";
    }) as never);
    const user = userEvent.setup();
    openAs(withWrite);

    await user.click(
      within(
        await screen.findByRole("status", { name: "Archived patient" }),
      ).getByRole("button", {
        name: "Restore",
      }),
    );

    await waitFor(() =>
      expect(patients.restorePatient).toHaveBeenCalledWith({
        params: { id: "p1" },
      }),
    );
    expect(
      await screen.findByText("The patient is restored"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole("status", { name: "Archived patient" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("offers no Restore to an account that may not change patients", async () => {
    openAs(
      makeClaims({
        userId: "u3",
        practiceId: "000000000000000000000001",
        role: {
          name: "READER",
          accessResources: [
            { resource: "PATIENTS", accessPrivilege: "READ_ALL" },
          ],
        },
      }),
    );

    const notice = await screen.findByRole("status", {
      name: "Archived patient",
    });
    expect(
      within(notice).queryByRole("button", { name: "Restore" }),
    ).not.toBeInTheDocument();
  });

  it("says nothing about archiving for an active patient", async () => {
    patients.getPatientDataById.mockResolvedValue(patient as never);
    openAs(withWrite);
    await screen.findByRole("table");
    expect(
      screen.queryByRole("status", { name: "Archived patient" }),
    ).not.toBeInTheDocument();
  });
});

describe("EditAppointment with an archived act", () => {
  beforeEach(() => {
    // Only Scaling is still active; Whitening was archived after the appointment.
    medical.getActsPaginated.mockResolvedValue(paged([scaling]) as never);
    medical.getAppointmentDataById.mockResolvedValue(
      makeAppointment({
        _id: "ap1",
        startsAt: STORED_START,
        endsAt: plusMinutes(STORED_START, 30),
        notes: "Previous visit notes",
        confirmedPrice: 95,
        paymentStatus: "PAID",
        acts: [
          { _id: "x1", id: "a9", teeth: "11", name: "Whitening", price: 95 },
        ],
      }) as never,
    );
  });

  const openEdit = async () => {
    open(EDIT);
    await screen.findByRole("heading", { level: 1, name: "Edit appointment" });
  };

  it("shows the archived act selected, with its stored name and price", async () => {
    await openEdit();
    const select = screen.getByRole("combobox", { name: "Medical Act 1" });
    expect(select).toHaveValue("a9");
    expect(
      within(select).getByRole("option", {
        name: "Whitening - $95 (archived)",
      }),
    ).toBeInTheDocument();
  });

  it("offers the active acts with their current prices to a new procedure, the archived one only labelled as archived", async () => {
    const user = userEvent.setup();
    await openEdit();
    await user.click(
      screen.getByRole("button", { name: "Add Medical Procedure" }),
    );
    const added = screen.getByRole("combobox", { name: "Medical Act 2" });
    expect(
      within(added).getByRole("option", { name: "Scaling - $80" }),
    ).toBeInTheDocument();
    expect(
      within(added).getByRole("option", { name: "Whitening - $95 (archived)" }),
    ).toBeInTheDocument();
    expect(
      within(added).queryByRole("option", { name: "Whitening - $95" }),
    ).not.toBeInTheDocument();
  });

  it("saves without sending the acts when they did not change, so the archived act is kept", async () => {
    medical.updateAppointmentData.mockResolvedValue("OK" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.type(screen.getByLabelText(/Appointment Notes/), "!");
    await user.click(
      screen.getByRole("button", { name: "Update Appointment" }),
    );
    await waitFor(() =>
      expect(medical.updateAppointmentData).toHaveBeenCalledOnce(),
    );
    expect(medical.updateAppointmentData.mock.calls[0][0].body).toEqual({
      notes: "Previous visit notes!",
    });
  });

  it("sends the archived act's id again when another act is added, and proposes the stored price for it", async () => {
    medical.updateAppointmentData.mockResolvedValue("OK" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.click(
      screen.getByRole("button", { name: "Add Medical Procedure" }),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Medical Act 2" }),
      "a1",
    );
    await waitFor(() =>
      expect(screen.getByLabelText(/Total Cost/)).toHaveValue(175),
    );
    await user.click(
      screen.getByRole("button", { name: "Update Appointment" }),
    );
    await waitFor(() =>
      expect(medical.updateAppointmentData).toHaveBeenCalledOnce(),
    );
    expect(medical.updateAppointmentData.mock.calls[0][0].body.acts).toEqual([
      { id: "a9", teeth: "11" },
      { id: "a1" },
    ]);
  });
});
