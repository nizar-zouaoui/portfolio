import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { makeAct, makeAppointment, makePatient, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import patientRoutes from "..";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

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
  date: "2030-03-05T12:00:00.000Z",
  paymentStatus: "PAID",
  acts: [
    { _id: "x1", id: "a1", name: "Scaling", teeth: "11" },
    { _id: "x2", id: "a2", name: "Filling" },
  ],
});
const pending = makeAppointment({
  _id: "ap2",
  date: "2030-04-10T12:00:00.000Z",
  paymentStatus: "PENDING",
  acts: [{ _id: "x3", id: "a1", name: "Scaling" }],
});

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
    paged([paid, pending], { totalCount: 12 }) as never
  );
  medical.getActsPaginated.mockResolvedValue(paged([scaling, filling]) as never);
  medical.getAppointmentDataById.mockResolvedValue(
    makeAppointment({
      _id: "ap1",
      date: "2001-02-03T00:00:00.000Z",
      notes: "Previous visit notes",
      confirmedPrice: 70,
      paymentStatus: "PAID",
      acts: [{ _id: "x1", id: "a2", teeth: "11" }],
    }) as never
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

  it("shows the acts of an appointment with their teeth", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(screen.getByText("Tooth 11")).toBeInTheDocument();
    expect(screen.getByText("Filling")).toBeInTheDocument();
  });

  it("shows the real total of appointments and labels the page-only figures", async () => {
    open(LIST);
    await screen.findByRole("table");
    expect(screen.getByText("12 appointments for this patient")).toBeInTheDocument();
    const total = screen.getByText("Total Appointments").parentElement!;
    expect(within(total).getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Paid (on this page)")).toBeInTheDocument();
    expect(screen.getByText("Pending Payment (on this page)")).toBeInTheDocument();
    const procedures = screen.getByText("Total Procedures (on this page)").parentElement!;
    expect(within(procedures).getByText("3")).toBeInTheDocument();
  });

  it("links each row to its edit page", async () => {
    open(LIST);
    await screen.findByRole("table");
    const row = screen.getByText("March 05, 2030").closest("tr")!;
    expect(within(row).getByRole("link", { name: /Edit/ })).toHaveAttribute(
      "href",
      `${LIST}/mh1/appointments/edit/ap1`
    );
  });
});

describe("AppointmentsList delete", () => {
  const deleteButton = (date: string) =>
    within(screen.getByText(date).closest("tr")!).getByRole("button", {
      name: /Delete/,
    });

  it("asks for confirmation naming the appointment date", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open(LIST);
    await screen.findByRole("table");
    await userEvent.click(deleteButton("March 05, 2030"));
    expect(confirm).toHaveBeenCalledWith(
      "Delete appointment of March 05, 2030? This cannot be undone."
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
      })
    );
    expect(
      await screen.findByText("Successfully deleted the appointment")
    ).toBeInTheDocument();
  });

  it("reloads the list after a delete and stays on the page", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    medical.deleteAppointmentData.mockResolvedValue("deleted" as never);
    const { router } = open(LIST);
    await screen.findByRole("table");
    const before = medical.getMedicalHistoryDataById.mock.calls.length;
    medical.getMedicalHistoryDataById.mockResolvedValue(
      paged([paid], { totalCount: 11 }) as never
    );

    await userEvent.click(deleteButton("April 10, 2030"));

    await waitFor(() =>
      expect(screen.queryByText("April 10, 2030")).not.toBeInTheDocument()
    );
    expect(medical.getMedicalHistoryDataById.mock.calls.length).toBeGreaterThan(
      before
    );
    expect(router.state.location.pathname).toBe(LIST);
    expect(screen.getByText("11 appointments for this patient")).toBeInTheDocument();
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

describe("AddAppointment", () => {
  it("loads up to 100 acts so each of them can be picked", async () => {
    open(ADD);
    await screen.findByRole("heading", { name: "Schedule New Appointment" });
    expect(medical.getActsPaginated).toHaveBeenCalledWith({
      query: { limit: 100 },
    });
  });

  it("creates the appointment with a single act id, a total and a date", async () => {
    medical.addAppointmentData.mockResolvedValue("created" as never);
    const user = userEvent.setup();
    open(ADD);
    await screen.findByRole("heading", { name: "Schedule New Appointment" });

    await user.click(screen.getByRole("button", { name: "Add Medical Procedure" }));
    const select = screen.getByRole("combobox", { name: "Medical Act 1" });
    await user.selectOptions(
      select,
      within(select).getByRole("option", { name: /^Filling/ })
    );
    await user.type(screen.getByLabelText("Affected Teeth 1"), "24");
    await user.type(screen.getByLabelText(/Appointment Notes/), "Filling on 24");
    await user.click(screen.getByRole("radio", { name: "Pending" }));
    await user.click(screen.getByRole("button", { name: "Schedule Appointment" }));

    await waitFor(() => expect(medical.addAppointmentData).toHaveBeenCalledOnce());
    const { body, params } = medical.addAppointmentData.mock.calls[0][0];
    expect(params).toEqual({ medicalHistoryId: "mh1" });
    expect(body.acts).toEqual([{ id: "a2", teeth: "24" }]);
    expect(body.confirmedPrice).toBe(120.5);
    expect(body.paymentStatus).toBe("PENDING");
    expect(body.date).toBeInstanceOf(Date);
    expect(
      await screen.findByText("Successfully added the appointment")
    ).toBeInTheDocument();
  });

  it("shows an error toast when the API refuses", async () => {
    medical.addAppointmentData.mockRejectedValue(new Error("422"));
    const user = userEvent.setup();
    open(ADD);
    await screen.findByRole("heading", { name: "Schedule New Appointment" });
    await user.click(screen.getByRole("button", { name: "Add Medical Procedure" }));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Medical Act 1" }),
      "a1"
    );
    await user.type(screen.getByLabelText(/Appointment Notes/), "Cleaning today");
    await user.click(screen.getByRole("radio", { name: "Paid" }));
    await user.click(screen.getByRole("button", { name: "Schedule Appointment" }));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });
});

describe("EditAppointment", () => {
  const openEdit = async () => {
    open(EDIT);
    await screen.findByRole("heading", { name: "Edit Appointment" });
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
    expect(screen.getByLabelText(/Appointment Date/)).toHaveValue("2001-02-03");
    expect(screen.getByLabelText(/Total Cost/)).toHaveValue(70);
    expect(screen.getByRole("combobox", { name: "Medical Act 1" })).toHaveValue(
      "a2"
    );
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
  });

  it("sends only what changed, with the date as a Date when it changed", async () => {
    medical.updateAppointmentData.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.clear(screen.getByLabelText(/Appointment Date/));
    await user.type(screen.getByLabelText(/Appointment Date/), "2999-01-01");
    await user.click(screen.getByRole("button", { name: "Update Appointment" }));
    await waitFor(() => expect(medical.updateAppointmentData).toHaveBeenCalledOnce());
    const { body, params } = medical.updateAppointmentData.mock.calls[0][0];
    expect(params).toEqual({ id: "ap1" });
    expect(Object.keys(body)).toEqual(["date"]);
    expect(body.date).toEqual(new Date("2999-01-01"));
    expect(
      await screen.findByText("Successfully updated the appointment")
    ).toBeInTheDocument();
  });

  it("sends no date when only the notes changed", async () => {
    medical.updateAppointmentData.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await user.type(screen.getByLabelText(/Appointment Notes/), "!");
    await user.click(screen.getByRole("button", { name: "Update Appointment" }));
    await waitFor(() => expect(medical.updateAppointmentData).toHaveBeenCalledOnce());
    expect(medical.updateAppointmentData.mock.calls[0][0].body).toEqual({
      notes: "Previous visit notes!",
    });
  });
});
