import { Route, Routes } from "react-router";

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { answerConfirms } from "testing/confirm";
import { makePatient, paged } from "testing/fixtures";
import { renderWithProviders } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { type Claims, makeClaims } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { archivePatientConfirmation } from "helpers/archive";

import PatientsList, { ARCHIVED_PATIENTS_NOTE } from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
// An API error as axios reports it (generateApiMessage shows its message).
vi.mock("@nizar-repo/server-sdk", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isApiError: (error: unknown) =>
    (error as { isAxiosError?: unknown } | null)?.isAxiosError === true,
}));

const ann = makePatient();
const bob = makePatient({
  _id: "p0000000000000000000002",
  fullName: "Bob & <Co>",
  email: undefined,
  birthDate: "1985-01-01T00:00:00.000Z",
});

const getPatientData = sdkMock.patientsSDK.getPatientData;
const deletePatientData = sdkMock.patientsSDK.deletePatientData;
const restorePatient = sdkMock.patientsSDK.restorePatient;

const lastQuery = () =>
  getPatientData.mock.calls[getPatientData.mock.calls.length - 1][0].query;

// A member who may change patients (Add patient, Edit, Archive, Restore).
const writer = makeClaims({
  userId: "u2",
  practiceId: "000000000000000000000001",
  role: {
    name: "DOCTOR",
    accessResources: [
      { resource: "PATIENTS", accessPrivilege: "READ_ALL" },
      { resource: "PATIENTS", accessPrivilege: "WRITE" },
    ],
  },
});
// A member who may only read them.
const reader = makeClaims({
  userId: "u3",
  practiceId: "000000000000000000000001",
  role: {
    name: "READER",
    accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }],
  },
});

const setup = async (
  data = paged([ann, bob], { totalCount: 42 }),
  claims: Claims = writer,
) => {
  getPatientData.mockResolvedValue(data);
  const user = userEvent.setup({ delay: null });
  const view = renderWithProviders(
    <Routes>
      <Route path="/patients" element={<PatientsList />} />
    </Routes>,
    { route: "/patients", auth: { claims } },
  );
  await screen.findByRole("table");
  return { user, ...view };
};

const advance = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("PatientsList", () => {
  it("shows a row for each patient the SDK returned", async () => {
    await setup();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("Ann O'Brien")).toBeInTheDocument();
  });

  it("shows special characters in a name exactly as stored", async () => {
    await setup();
    expect(screen.getByText("Bob & <Co>")).toBeInTheDocument();
    expect(screen.queryByText(/&amp;|&#x27;/)).not.toBeInTheDocument();
  });

  it("asks for the first page, newest first, by default", async () => {
    await setup();
    expect(getPatientData).toHaveBeenCalledWith({
      query: {
        page: 1,
        limit: 10,
        keyword: "",
        "sort-direction": "desc",
        "sort-field": "createdAt",
      },
    });
  });

  it("asks only once when it mounts", async () => {
    await setup();
    await advance(1000);
    expect(getPatientData).toHaveBeenCalledTimes(1);
  });

  it("shows the real total of patients, not the size of the page", async () => {
    await setup();
    expect(screen.getByText("42 patients")).toBeInTheDocument();
  });

  it("shows no statistics cards and no record ids under the table", async () => {
    await setup();
    expect(screen.queryByText("Total Patients")).not.toBeInTheDocument();
    expect(screen.queryByText(/on this page/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^ID:/)).not.toBeInTheDocument();
  });

  it("shows 0 patients for an empty result", async () => {
    getPatientData.mockResolvedValue(paged([], { totalCount: 0 }));
    renderWithProviders(<PatientsList />, {
      route: "/patients",
      auth: { claims: writer },
    });
    expect(await screen.findByText("0 patients")).toBeInTheDocument();
    expect(screen.getByText("No patients yet.")).toBeInTheDocument();
  });

  it("names the table and its search", async () => {
    await setup();
    expect(screen.getByRole("table", { name: "Patients" })).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "Search patients" }),
    ).toBeInTheDocument();
  });

  it("offers Add patient to a member who may change patients", async () => {
    await setup();
    expect(screen.getByRole("link", { name: "Add patient" })).toHaveAttribute(
      "href",
      "/patients/add",
    );
  });

  it("shows no write action to a member who may only read patients", async () => {
    await setup(undefined, reader);
    expect(
      screen.queryByRole("link", { name: "Add patient" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Archive" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Appointments" })).toHaveLength(2);
  });

  it("shows the phone number in groups, the email or No email, and the age", async () => {
    await setup();
    const annRow = screen.getByText("Ann O'Brien").closest("tr")!;
    expect(within(annRow).getByText("20 123 456")).toBeInTheDocument();
    expect(within(annRow).getByText("ann@example.com")).toBeInTheDocument();
    expect(within(annRow).getByText(/^Age: \d+ years$/)).toBeInTheDocument();
    const bobRow = screen.getByText("Bob & <Co>").closest("tr")!;
    expect(within(bobRow).getByText("No email")).toBeInTheDocument();
  });

  it("says the list could not be loaded, never that there are no patients, and tries again", async () => {
    getPatientData.mockRejectedValue(new Error("Network Error"));
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<PatientsList />, {
      route: "/patients",
      auth: { claims: writer },
    });
    expect(
      await screen.findByRole("heading", {
        name: "The patients could not be loaded",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "The list did not arrive. Check your connection, then try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("No patients yet.")).not.toBeInTheDocument();
    getPatientData.mockResolvedValue(paged([ann]));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Ann O'Brien")).toBeInTheDocument();
  });

  it("changes the query to the typed keyword after the debounce, on page 1", async () => {
    const { user } = await setup();
    await user.type(screen.getByRole("searchbox"), "O'Brien");
    await advance(300);
    await waitFor(() => expect(lastQuery().keyword).toBe("O'Brien"));
    expect(lastQuery().page).toBe(1);
  });

  it("sorts by a column, ascending first", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Patient name" }));
    await waitFor(() => expect(lastQuery()["sort-field"]).toBe("fullName"));
    expect(lastQuery()["sort-direction"]).toBe("asc");
  });

  it("flips the direction when the same column is sorted again", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Patient name" }));
    await user.click(screen.getByRole("button", { name: "Patient name" }));
    await waitFor(() => expect(lastQuery()["sort-direction"]).toBe("desc"));
  });

  it("asks for the next page", async () => {
    const { user } = await setup(
      paged([ann], { totalCount: 25, totalPages: 3, hasNextPage: true }),
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(lastQuery().page).toBe(2));
  });

  it("links each row to its edit and medical history pages", async () => {
    await setup();
    const row = screen.getByText("Ann O'Brien").closest("tr")!;
    expect(within(row).getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      `/patients/edit/${ann._id}`,
    );
    expect(
      within(row).getByRole("link", { name: "Appointments" }),
    ).toHaveAttribute("href", `/patients/${ann._id}/medical-histories`);
  });
});

describe("PatientsList archive", () => {
  const archiveButton = (name: string) =>
    within(screen.getByText(name).closest("tr")!).getByRole("button", {
      name: /Archive/,
    });

  it("offers Archive, not Delete", async () => {
    await setup();
    expect(archiveButton("Ann O'Brien")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Delete/ }),
    ).not.toBeInTheDocument();
  });

  it("asks for confirmation naming the patient and saying what archiving means", async () => {
    const confirm = answerConfirms(false);
    const { user } = await setup();
    await user.click(archiveButton("Ann O'Brien"));
    expect(confirm).toHaveBeenCalledWith(
      archivePatientConfirmation("Ann O'Brien"),
    );
    const question = confirm.mock.calls[0][0]!;
    expect(question).toContain('Archive patient "Ann O\'Brien"?');
    expect(question).toContain(
      "hidden from the patient list and from matching suggestions",
    );
    expect(question).toContain(
      "medical history, appointments and any link to an online account are kept",
    );
    expect(question).toContain('restore them later under "Show archived"');
  });

  it("does not archive when the user cancels", async () => {
    answerConfirms(false);
    const { user } = await setup();
    await user.click(archiveButton("Ann O'Brien"));
    expect(deletePatientData).not.toHaveBeenCalled();
  });

  it("archives the patient once confirmed, then reloads the list", async () => {
    answerConfirms(true);
    deletePatientData.mockResolvedValue("OK");
    const { user } = await setup();
    await user.click(archiveButton("Bob & <Co>"));
    await waitFor(() =>
      expect(deletePatientData).toHaveBeenCalledWith({
        params: { id: bob._id },
      }),
    );
    expect(
      await screen.findByText("The patient is archived"),
    ).toBeInTheDocument();
    await waitFor(() => expect(getPatientData).toHaveBeenCalledTimes(2));
  });

  it("shows an error toast when the archive fails", async () => {
    answerConfirms(true);
    deletePatientData.mockRejectedValue(new Error("boom"));
    const { user } = await setup();
    await user.click(archiveButton("Ann O'Brien"));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });
});

describe("PatientsList show archived", () => {
  const archivedAnn = makePatient({ archived: true });

  it("lists the archived patients when the switch is on, with their medical history and Restore", async () => {
    const { user } = await setup();
    getPatientData.mockResolvedValue(paged([archivedAnn]));
    await user.click(screen.getByRole("switch", { name: "Show archived" }));
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ archived: "true", page: 1 }),
    );
    expect(await screen.findByText("1 archived patient")).toBeInTheDocument();
    expect(screen.getByText(ARCHIVED_PATIENTS_NOTE)).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Archived patients" }),
    ).toBeInTheDocument();
    const row = screen.getByText("Ann O'Brien").closest("tr")!;
    expect(
      within(row).getByRole("button", { name: /Restore/ }),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("link", { name: "Appointments" }),
    ).toHaveAttribute("href", `/patients/${archivedAnn._id}/medical-histories`);
    expect(
      within(row).queryByRole("button", { name: /Archive/ }),
    ).not.toBeInTheDocument();
  });

  it("restores a patient and reloads the list", async () => {
    restorePatient.mockResolvedValue("OK");
    const { user } = await setup(paged([archivedAnn]));
    await user.click(screen.getByRole("button", { name: /Restore/ }));
    await waitFor(() =>
      expect(restorePatient).toHaveBeenCalledWith({
        params: { id: archivedAnn._id },
      }),
    );
    expect(
      await screen.findByText("The patient is restored"),
    ).toBeInTheDocument();
    await waitFor(() => expect(getPatientData).toHaveBeenCalledTimes(2));
  });

  it("shows the API's message when an active patient has the same identity", async () => {
    restorePatient.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 409"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            message:
              "An active patient with the same name, birth date and phone number already exists. Change one of the two records, then restore this patient.",
          },
        },
      }),
    );
    const { user } = await setup(paged([archivedAnn]));
    await user.click(screen.getByRole("button", { name: /Restore/ }));
    expect(
      await screen.findByText(
        "An active patient with the same name, birth date and phone number already exists. Change one of the two records, then restore this patient.",
      ),
    ).toBeInTheDocument();
  });
});
