import { Route, Routes } from "react-router";

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { makePatient, paged } from "testing/fixtures";
import { renderWithProviders } from "testing/render";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import PatientsList from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const ann = makePatient();
const bob = makePatient({
  _id: "p0000000000000000000002",
  fullName: "Bob & <Co>",
  email: undefined,
  birthDate: "1985-01-01T00:00:00.000Z",
});

const getPatientData = vi.mocked(Api.patientsSDK.getPatientData);
const deletePatientData = vi.mocked(Api.patientsSDK.deletePatientData);

const lastQuery = () =>
  getPatientData.mock.calls[getPatientData.mock.calls.length - 1][0].query;

const setup = async (data = paged([ann, bob], { totalCount: 42 })) => {
  getPatientData.mockResolvedValue(data as never);
  const user = userEvent.setup({ delay: null });
  const view = renderWithProviders(
    <Routes>
      <Route path="/patients" element={<PatientsList />} />
    </Routes>,
    { route: "/patients" }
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
    expect(screen.getByText("42 patients registered")).toBeInTheDocument();
    const totalCard = screen.getByText("Total Patients").parentElement!;
    expect(within(totalCard).getByText("42")).toBeInTheDocument();
  });

  it("labels the figures it can only compute from the page as such", async () => {
    await setup();
    expect(
      screen.getByText("Birthdays This Month (on this page)")
    ).toBeInTheDocument();
    expect(
      screen.getByText("With Email Contacts (on this page)")
    ).toBeInTheDocument();
    expect(screen.queryByText("Birthdays This Month")).not.toBeInTheDocument();
  });

  it("counts the patients of the page that have an email", async () => {
    await setup();
    const card = screen.getByText("With Email Contacts (on this page)").parentElement!;
    expect(within(card).getByText("1")).toBeInTheDocument();
  });

  it("shows 0 patients for an empty result", async () => {
    getPatientData.mockResolvedValue(paged([], { totalCount: 0 }) as never);
    renderWithProviders(<PatientsList />, { route: "/patients" });
    expect(await screen.findByText("0 patients registered")).toBeInTheDocument();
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
    await user.click(screen.getByRole("button", { name: "Patient Name" }));
    await waitFor(() => expect(lastQuery()["sort-field"]).toBe("fullName"));
    expect(lastQuery()["sort-direction"]).toBe("asc");
  });

  it("flips the direction when the same column is sorted again", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Patient Name" }));
    await user.click(screen.getByRole("button", { name: "Patient Name" }));
    await waitFor(() => expect(lastQuery()["sort-direction"]).toBe("desc"));
  });

  it("asks for the next page", async () => {
    const { user } = await setup(
      paged([ann], { totalCount: 25, totalPages: 3, hasNextPage: true })
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(lastQuery().page).toBe(2));
  });

  it("links each row to its edit and medical history pages", async () => {
    await setup();
    const row = screen.getByText("Ann O'Brien").closest("tr")!;
    expect(
      within(row).getByRole("link", { name: /Edit/ })
    ).toHaveAttribute("href", `/patients/edit/${ann._id}`);
    expect(
      within(row).getByRole("link", { name: /Medical History/ })
    ).toHaveAttribute("href", `/patients/${ann._id}/medical-histories`);
  });
});

describe("PatientsList delete", () => {
  const deleteButton = (name: string) =>
    within(screen.getByText(name).closest("tr")!).getByRole("button", {
      name: /Delete/,
    });

  it("asks for confirmation naming the patient", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user } = await setup();
    await user.click(deleteButton("Ann O'Brien"));
    expect(confirm).toHaveBeenCalledWith(
      `Delete patient "Ann O'Brien"? This cannot be undone.`
    );
  });

  it("does not delete when the user cancels", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user } = await setup();
    await user.click(deleteButton("Ann O'Brien"));
    expect(deletePatientData).not.toHaveBeenCalled();
  });

  it("deletes the patient once confirmed, then reloads the list", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    deletePatientData.mockResolvedValue("deleted" as never);
    const { user } = await setup();
    await user.click(deleteButton("Bob & <Co>"));
    await waitFor(() =>
      expect(deletePatientData).toHaveBeenCalledWith({
        params: { id: bob._id },
      })
    );
    expect(
      await screen.findByText("Successfully deleted the patient")
    ).toBeInTheDocument();
    await waitFor(() => expect(getPatientData).toHaveBeenCalledTimes(2));
  });

  it("shows an error toast when the delete fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    deletePatientData.mockRejectedValue(new Error("boom"));
    const { user } = await setup();
    await user.click(deleteButton("Ann O'Brien"));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });
});
