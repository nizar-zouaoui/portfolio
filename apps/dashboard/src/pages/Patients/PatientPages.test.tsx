import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { makePatient, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { afterEach, describe, expect, it, vi } from "vitest";

import patientRoutes from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const addPatientData = vi.mocked(Api.patientsSDK.addPatientData);
const updatePatientData = vi.mocked(Api.patientsSDK.updatePatientData);
const getPatientDataById = vi.mocked(Api.patientsSDK.getPatientDataById);

const patient = makePatient();

const open = (path: string) => {
  vi.mocked(Api.patientsSDK.getPatientData).mockResolvedValue(
    paged([patient]) as never,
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
    addPatientData.mockResolvedValue("created" as never);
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
    getPatientDataById.mockResolvedValue(patient as never);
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
    updatePatientData.mockResolvedValue("updated" as never);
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
    updatePatientData.mockResolvedValue("updated" as never);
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
    updatePatientData.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await type(user, /Full name/, "Ann Smith");
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    expect(
      await screen.findByText("Successfully updated the patient"),
    ).toBeInTheDocument();
  });

  it("shows an error page when the patient cannot be loaded", async () => {
    getPatientDataById.mockRejectedValue(new Error("404"));
    open(`/patients/edit/${patient._id}`);
    expect(await screen.findByText("Failed to load data")).toBeInTheDocument();
  });
});
