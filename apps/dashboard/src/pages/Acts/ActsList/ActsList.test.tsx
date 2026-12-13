import { Route, Routes } from "react-router";

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { answerConfirms } from "testing/confirm";
import { makeAct, paged } from "testing/fixtures";
import { renderWithProviders } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { archiveActConfirmation } from "helpers/archive";

import ActsList from ".";
import { restoreActConfirmation } from "./useActList";
import { asPhone } from "../asPhone";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
// An API error as axios reports it (generateApiMessage shows its message).
vi.mock("@nizar-repo/server-sdk", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isApiError: (error: unknown) =>
    (error as { isAxiosError?: unknown } | null)?.isAxiosError === true,
}));

const longText = "A".repeat(150);
const scaling = makeAct();
const crown = makeAct({
  _id: "a0000000000000000000002",
  name: "Crown & Bridge",
  price: 250.5,
  description: longText,
  durationMinutes: 90,
});

const getActsPaginated = sdkMock.medicalHistoriesSDK.getActsPaginated;
const deleteActData = sdkMock.medicalHistoriesSDK.deleteActData;
const restoreAct = sdkMock.medicalHistoriesSDK.restoreAct;

const lastQuery = () =>
  getActsPaginated.mock.calls[getActsPaginated.mock.calls.length - 1][0].query;

const setup = async (data = paged([scaling, crown], { totalCount: 30 })) => {
  getActsPaginated.mockResolvedValue(data);
  const user = userEvent.setup({ delay: null });
  const view = renderWithProviders(
    <Routes>
      <Route path="/acts" element={<ActsList />} />
    </Routes>,
    { route: "/acts" },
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

describe("ActsList", () => {
  it("shows a row for each act the SDK returned", async () => {
    await setup();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("Scaling")).toBeInTheDocument();
    expect(screen.getByText("Crown & Bridge")).toBeInTheDocument();
  });

  it("shows the price in the app's currency", async () => {
    await setup();
    expect(screen.getByText("80 DT")).toBeInTheDocument();
    expect(screen.getByText("250.500 DT")).toBeInTheDocument();
  });

  it("shows each act's duration", async () => {
    await setup();
    expect(
      screen.getByRole("columnheader", { name: "Duration" }),
    ).toBeInTheDocument();
    const [, scalingRow, crownRow] = screen.getAllByRole("row");
    // Scaling has no stored duration (an older act): it reads as 30.
    expect(scalingRow).toHaveTextContent("30 min");
    expect(crownRow).toHaveTextContent("1 h 30 min");
  });

  it("asks for the first page, newest first, by default", async () => {
    await setup();
    expect(getActsPaginated).toHaveBeenCalledWith({
      query: {
        page: 1,
        limit: 10,
        keyword: "",
        "sort-direction": "desc",
        "sort-field": "createdAt",
      },
    });
  });

  it("shows the real total of acts, not the size of the page", async () => {
    await setup();
    expect(screen.getByText("30 acts")).toBeInTheDocument();
  });

  it("shows no statistics cards and no record ids under the table", async () => {
    await setup();
    expect(screen.queryByText("Total Acts")).not.toBeInTheDocument();
    expect(screen.queryByText(/on this page/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Act ID/)).not.toBeInTheDocument();
  });

  it("changes the query to the typed keyword after the debounce", async () => {
    const { user } = await setup();
    await user.type(screen.getByRole("searchbox"), "scal");
    await advance(300);
    await waitFor(() => expect(lastQuery().keyword).toBe("scal"));
    expect(lastQuery().page).toBe(1);
  });

  it("sorts by price", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("button", { name: "Price" }));
    await waitFor(() => expect(lastQuery()["sort-field"]).toBe("price"));
    expect(lastQuery()["sort-direction"]).toBe("asc");
  });

  it("asks for the next page", async () => {
    const { user } = await setup(
      paged([scaling], { totalCount: 30, totalPages: 3, hasNextPage: true }),
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(lastQuery().page).toBe(2));
  });
});

describe("ActsList descriptions", () => {
  it("shows a short description in full, without Read more", async () => {
    await setup(paged([scaling]));
    expect(screen.getByText(scaling.description)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Read more" }),
    ).not.toBeInTheDocument();
  });

  it("cuts a long description and offers Read more", async () => {
    await setup(paged([crown]));
    expect(screen.getByText(`${"A".repeat(100)}...`)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Read more" }),
    ).toBeInTheDocument();
  });

  it("shows the whole description when Read more is pressed", async () => {
    const { user } = await setup(paged([crown]));
    await user.click(screen.getByRole("button", { name: "Read more" }));
    expect(screen.getByText(longText)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("cuts the description again on Show less", async () => {
    const { user } = await setup(paged([crown]));
    await user.click(screen.getByRole("button", { name: "Read more" }));
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.getByText(`${"A".repeat(100)}...`)).toBeInTheDocument();
  });
});

describe("ActsList archive", () => {
  const archiveButton = (name: string) =>
    within(screen.getByText(name).closest("tr")!).getByRole("button", {
      name: /Archive/,
    });

  it("offers Archive, not Delete", async () => {
    await setup();
    expect(archiveButton("Scaling")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Delete/ }),
    ).not.toBeInTheDocument();
  });

  it("asks for confirmation naming the act and saying what archiving means", async () => {
    const confirm = answerConfirms(false);
    const { user } = await setup();
    await user.click(archiveButton("Scaling"));
    expect(confirm).toHaveBeenCalledWith(archiveActConfirmation("Scaling"));
    const question = confirm.mock.calls[0][0]!;
    expect(question).toContain('Archive act "Scaling"?');
    expect(question).toContain(
      "hidden from the act list, from new appointments and from online booking",
    );
    expect(question).toContain(
      "Existing appointments keep it with the name and price they were made with",
    );
    expect(question).toContain('restore it later under "Show archived"');
  });

  it("does not archive when the user cancels", async () => {
    answerConfirms(false);
    const { user } = await setup();
    await user.click(archiveButton("Scaling"));
    expect(deleteActData).not.toHaveBeenCalled();
  });

  it("archives the act once confirmed, then reloads the list", async () => {
    answerConfirms(true);
    deleteActData.mockResolvedValue("OK");
    const { user } = await setup();
    await user.click(archiveButton("Scaling"));
    await waitFor(() =>
      expect(deleteActData).toHaveBeenCalledWith({
        params: { id: scaling._id },
      }),
    );
    expect(await screen.findByText("The act is archived")).toBeInTheDocument();
    await waitFor(() => expect(getActsPaginated).toHaveBeenCalledTimes(2));
  });

  it("shows an error toast when the archive fails", async () => {
    answerConfirms(true);
    deleteActData.mockRejectedValue(new Error("boom"));
    const { user } = await setup();
    await user.click(archiveButton("Scaling"));
    expect(
      await screen.findByText("The act could not be archived"),
    ).toBeInTheDocument();
    expect(screen.getByText("Please try again in a moment.")).toBeInTheDocument();
  });
});

describe("ActsList show archived", () => {
  const archivedScaling = makeAct({ archived: true });

  it("lists the archived acts when the switch is on, from the first page", async () => {
    const { user } = await setup();
    getActsPaginated.mockResolvedValue(paged([archivedScaling]));
    await user.click(screen.getByRole("switch", { name: "Show archived" }));
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ archived: "true", page: 1 }),
    );
    expect(await screen.findByText("1 archived act")).toBeInTheDocument();
    const row = screen.getByText("Scaling").closest("tr")!;
    expect(
      within(row).getByRole("button", { name: /Restore/ }),
    ).toBeInTheDocument();
    expect(
      within(row).queryByRole("button", { name: /Archive/ }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole("button", { name: /Edit/ }),
    ).not.toBeInTheDocument();
  });

  it("goes back to the active acts when the switch is turned off", async () => {
    const { user } = await setup();
    const toggle = screen.getByRole("switch", { name: "Show archived" });
    await user.click(toggle);
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ archived: "true" }),
    );
    await user.click(toggle);
    await waitFor(() => expect(lastQuery()).not.toHaveProperty("archived"));
  });

  it("opens on the archived acts when the address says so", async () => {
    getActsPaginated.mockResolvedValue(paged([archivedScaling]));
    renderWithProviders(
      <Routes>
        <Route path="/acts" element={<ActsList />} />
      </Routes>,
      { route: "/acts?archived=true" },
    );
    await screen.findByRole("table");
    expect(lastQuery()).toMatchObject({ archived: "true" });
    expect(screen.getByRole("switch", { name: "Show archived" })).toBeChecked();
  });

  it("asks before restoring, and restores nothing when the user cancels", async () => {
    const confirm = answerConfirms(false);
    const { user } = await setup(paged([archivedScaling]));
    await user.click(screen.getByRole("button", { name: /Restore/ }));
    await waitFor(() =>
      expect(confirm).toHaveBeenCalledWith(restoreActConfirmation("Scaling")),
    );
    expect(confirm.mock.calls[0][0]).toContain('Restore act "Scaling"?');
    expect(restoreAct).not.toHaveBeenCalled();
  });

  it("restores an act and reloads the list", async () => {
    answerConfirms(true);
    restoreAct.mockResolvedValue("OK");
    const { user } = await setup(paged([archivedScaling]));
    await user.click(screen.getByRole("button", { name: /Restore/ }));
    await waitFor(() =>
      expect(restoreAct).toHaveBeenCalledWith({
        params: { id: archivedScaling._id },
      }),
    );
    expect(await screen.findByText("The act is restored")).toBeInTheDocument();
    await waitFor(() => expect(getActsPaginated).toHaveBeenCalledTimes(2));
  });

  it("shows the API's message when the name is taken by an active act", async () => {
    answerConfirms(true);
    restoreAct.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 409"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            message:
              'An active act is already named "Scaling". Rename one of them, then restore this act.',
          },
        },
      }),
    );
    const { user } = await setup(paged([archivedScaling]));
    await user.click(screen.getByRole("button", { name: /Restore/ }));
    expect(
      await screen.findByText("The act could not be restored"),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        'An active act is already named "Scaling". Rename one of them, then restore this act.',
      ),
    ).toBeInTheDocument();
  });
});

describe("ActsList states", () => {
  it("shows the count under the title, the search and the table's footer", async () => {
    await setup(paged([scaling, crown]));
    expect(screen.getByRole("heading", { level: 1, name: "Acts" })).toBeInTheDocument();
    expect(screen.getByText("2 acts")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search acts" })).toBeInTheDocument();
    expect(screen.getByText("Showing 2 of 2 acts")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add act" })).toHaveAttribute("href", "/acts/add");
  });

  it("says when there are no acts yet, with a way to add one", async () => {
    getActsPaginated.mockResolvedValue(paged([]));
    renderWithProviders(
      <Routes>
        <Route path="/acts" element={<ActsList />} />
      </Routes>,
      { route: "/acts" },
    );
    expect(await screen.findByText("No acts yet.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Add act" })).toHaveLength(2);
  });

  it("says the acts could not be loaded, never an empty list, and tries again", async () => {
    getActsPaginated.mockRejectedValueOnce(new Error("offline"));
    renderWithProviders(
      <Routes>
        <Route path="/acts" element={<ActsList />} />
      </Routes>,
      { route: "/acts" },
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("The acts could not be loaded.");
    expect(screen.queryByText("No acts yet.")).not.toBeInTheDocument();
    getActsPaginated.mockResolvedValue(paged([scaling]));
    await userEvent.setup({ delay: null }).click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Scaling")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains what archived acts are while Show archived is on", async () => {
    getActsPaginated.mockResolvedValue(paged([makeAct({ archived: true })]));
    renderWithProviders(
      <Routes>
        <Route path="/acts" element={<ActsList />} />
      </Routes>,
      { route: "/acts?archived=true" },
    );
    expect(
      await screen.findByText(/Archived acts are hidden from new appointments/),
    ).toBeInTheDocument();
    expect(screen.getByText("Archived")).toBeInTheDocument();
  });

  it("shows one card per act on a phone, with its actions", async () => {
    asPhone();
    getActsPaginated.mockResolvedValue(paged([scaling, crown]));
    renderWithProviders(
      <Routes>
        <Route path="/acts" element={<ActsList />} />
      </Routes>,
      { route: "/acts" },
    );
    const list = await screen.findByRole("list", { name: "Acts" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const card = within(list).getByRole("article", { name: "Scaling" });
    expect(card).toHaveTextContent("80 DT");
    expect(card).toHaveTextContent("Not bookable online");
    expect(within(card).getByRole("link", { name: "Edit" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Archive" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search acts" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Show archived" })).toBeInTheDocument();
  });
});
