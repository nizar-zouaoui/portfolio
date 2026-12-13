import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makePatient, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { afterEach, describe, expect, it, vi } from "vitest";

import patientRoutes from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
// An API error as axios reports it (the pages read its status and message).
vi.mock("@nizar-repo/server-sdk", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isApiError: (error: unknown) =>
    (error as { isAxiosError?: unknown } | null)?.isAxiosError === true,
}));

/** A refused call as axios reports it. */
const apiError = (status: number, data: Record<string, unknown>) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

const addPatientData = sdkMock.patientsSDK.addPatientData;
const updatePatientData = sdkMock.patientsSDK.updatePatientData;
const getPatientDataById = sdkMock.patientsSDK.getPatientDataById;

const patient = makePatient();

const open = (path: string) => {
  sdkMock.patientsSDK.getPatientData.mockResolvedValue(
    paged([patient]),
  );
  return renderRoutes(
    [
      { path: "/patients", children: patientRoutes },
      { path: "/", element: <p>home</p> },
    ],
    // a history entry below the form, so navigate(-1) has somewhere to go
    { route: path },
  );
};

const type = async (
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
  text: string,
) => {
  await user.clear(screen.getByLabelText(label));
  await user.type(screen.getByLabelText(label), text);
};

afterEach(() => vi.clearAllMocks());

describe("AddPatient", () => {
  it("posts the patient with the birth date as a Date and shows a toast", async () => {
    addPatientData.mockResolvedValue("created");
    const user = userEvent.setup();
    open("/patients/add");
    await type(user, /Full name/, "Ann O'Brien");
    await type(user, /Birth date/, "1990-05-01");
    await type(user, /Phone number/, "20123456");
    await type(user, /Email address/, "ann@example.com");
    await user.click(screen.getByRole("button", { name: "Save patient" }));

    await waitFor(() => expect(addPatientData).toHaveBeenCalledOnce());
    const { body } = addPatientData.mock.calls[0][0];
    expect(body).toEqual({
      fullName: "Ann O'Brien",
      birthDate: new Date("1990-05-01"),
      phoneNumber: "20123456",
      email: "ann@example.com",
    });
    expect(body.birthDate).toBeInstanceOf(Date);
    expect(
      await screen.findByText("Successfully added the patient"),
    ).toBeInTheDocument();
  });

  it("says a duplicate patient in plain words above the form, not in a toast", async () => {
    addPatientData.mockRejectedValue(
      apiError(400, {
        message: "Duplicate keys",
        fields: [
          { path: "fullName", msg: "Please provide another value for fullName" },
        ],
      }),
    );
    const user = userEvent.setup();
    open("/patients/add");
    await type(user, /Full name/, "Ann O'Brien");
    await type(user, /Birth date/, "1990-05-01");
    await type(user, /Phone number/, "20123456");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    expect(
      await screen.findByText("This patient is already in your list"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "An active patient has the same full name, birth date and phone number. Look for them in the patient list, or change one of the three if this is someone else.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Duplicate keys")).not.toBeInTheDocument();
  });

  it("shows the server's field checks above the form", async () => {
    addPatientData.mockRejectedValue(
      apiError(422, {
        message: "Validation failed",
        fields: [{ path: "phoneNumber", msg: "Invalid Phone Number" }],
      }),
    );
    const user = userEvent.setup();
    open("/patients/add");
    await type(user, /Full name/, "Ann O'Brien");
    await type(user, /Birth date/, "1990-05-01");
    await type(user, /Phone number/, "20123456");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid Phone Number",
    );
  });

  it("offers Cancel, a link back to the patient list", () => {
    open("/patients/add");
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/patients",
    );
  });

  it("from the calendar, says the start is kept and opens the new patient's appointment form after saving", async () => {
    const start = "2030-06-01T09:00:00.000Z";
    addPatientData.mockResolvedValue("OK");
    sdkMock.medicalHistoriesSDK.getActsPaginated.mockResolvedValue(paged([]));
    getPatientDataById.mockResolvedValue(patient);
    const user = userEvent.setup();
    open(`/patients/add?startsAt=${encodeURIComponent(start)}`);
    expect(
      screen.getByText(/^Opened from the calendar: /),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/calendar",
    );
    await type(user, /Full name/, "Ann O'Brien");
    await type(user, /Birth date/, "1990-05-01");
    await type(user, /Phone number/, "20123456");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    // The new record is found again by its name, birth date and phone.
    await waitFor(() =>
      expect(sdkMock.patientsSDK.getPatientData).toHaveBeenCalledWith({
        query: { keyword: "Ann O'Brien", page: 1, limit: 100 },
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "New appointment" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Opened from the calendar: the start is filled in. You can still change it here.",
      ),
    ).toBeInTheDocument();
  });

  it("shows an error toast and stays on the form when the API refuses", async () => {
    addPatientData.mockRejectedValue(new Error("422"));
    const user = userEvent.setup();
    open("/patients/add");
    await type(user, /Full name/, "Ann");
    await type(user, /Phone number/, "20123456");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toBeInTheDocument();
  });
});

describe("EditPatient", () => {
  const openEdit = async () => {
    getPatientDataById.mockResolvedValue(patient);
    const view = open(`/patients/edit/${patient._id}`);
    await screen.findByLabelText(/Full name/);
    return view;
  };

  it("loads the patient and shows its values", async () => {
    await openEdit();
    expect(getPatientDataById).toHaveBeenCalledWith({
      params: { id: patient._id },
    });
    expect(screen.getByLabelText(/Full name/)).toHaveValue("Ann O'Brien");
    expect(screen.getByLabelText(/Birth date/)).toHaveValue("1990-05-01");
    expect(screen.getByLabelText(/Phone number/)).toHaveValue("20123456");
    expect(screen.getByLabelText(/Email address/)).toHaveValue(
      "ann@example.com",
    );
  });

  it("sends only the changed field", async () => {
    updatePatientData.mockResolvedValue("updated");
    const user = userEvent.setup();
    await openEdit();
    await type(user, /Phone number/, "98765432");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    await waitFor(() => expect(updatePatientData).toHaveBeenCalledOnce());
    expect(updatePatientData.mock.calls[0][0]).toEqual({
      params: { id: patient._id },
      body: { phoneNumber: "98765432" },
    });
  });

  it("sends a changed birth date as a Date, not as text", async () => {
    updatePatientData.mockResolvedValue("updated");
    const user = userEvent.setup();
    await openEdit();
    await type(user, /Birth date/, "1991-06-02");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    await waitFor(() => expect(updatePatientData).toHaveBeenCalledOnce());
    const { body } = updatePatientData.mock.calls[0][0];
    expect(body.birthDate).toBeInstanceOf(Date);
    expect(body.birthDate).toEqual(new Date("1991-06-02"));
  });

  it("shows a toast after saving", async () => {
    updatePatientData.mockResolvedValue("updated");
    const user = userEvent.setup();
    await openEdit();
    await type(user, /Full name/, "Ann Smith");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    expect(
      await screen.findByText("Successfully updated the patient"),
    ).toBeInTheDocument();
  });

  it("shows an error page with a way back and Try again when the patient cannot be loaded", async () => {
    getPatientDataById.mockRejectedValue(new Error("Network Error"));
    open(`/patients/edit/${patient._id}`);
    expect(
      await screen.findByRole("heading", {
        name: "The patient could not be loaded",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to patients" }),
    ).toHaveAttribute("href", "/patients");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("says the patient was not found for a 404", async () => {
    getPatientDataById.mockRejectedValue(
      apiError(404, { message: "Patient not found" }),
    );
    open(`/patients/edit/${patient._id}`);
    expect(
      await screen.findByRole("heading", { name: "This patient was not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("It may have been removed. Go back to the patient list."),
    ).toBeInTheDocument();
  });

  it("titles the form with the patient's name", async () => {
    await openEdit();
    expect(screen.getByRole("form", { name: "Ann O'Brien" })).toBeInTheDocument();
  });
});
