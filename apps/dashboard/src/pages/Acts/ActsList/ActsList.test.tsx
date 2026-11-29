import { Route, Routes } from "react-router";

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { makeAct, paged } from "testing/fixtures";
import { renderWithProviders } from "testing/render";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ActsList from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const longText = "A".repeat(150);
const scaling = makeAct();
const crown = makeAct({
  _id: "a0000000000000000000002",
  name: "Crown & Bridge",
  price: 250.5,
  description: longText,
});

const getActsPaginated = vi.mocked(Api.medicalHistoriesSDK.getActsPaginated);
const deleteActData = vi.mocked(Api.medicalHistoriesSDK.deleteActData);

const lastQuery = () =>
  getActsPaginated.mock.calls[getActsPaginated.mock.calls.length - 1][0].query;

const setup = async (data = paged([scaling, crown], { totalCount: 30 })) => {
  getActsPaginated.mockResolvedValue(data as never);
  const user = userEvent.setup({ delay: null });
  const view = renderWithProviders(
    <Routes>
      <Route path="/acts" element={<ActsList />} />
    </Routes>,
    { route: "/acts" }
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

  it("shows the price with two decimals", async () => {
    await setup();
    expect(screen.getByText("$80.00")).toBeInTheDocument();
    expect(screen.getByText("$250.50")).toBeInTheDocument();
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
    expect(screen.getByText("30 medical acts in your catalog")).toBeInTheDocument();
    const totalCard = screen.getByText("Total Acts").parentElement!;
    expect(within(totalCard).getByText("30")).toBeInTheDocument();
  });

  it("labels the sums computed from the page as such", async () => {
    await setup();
    const value = screen.getByText("Total Value (on this page)").parentElement!;
    expect(within(value).getByText("$330.50")).toBeInTheDocument();
    const average = screen.getByText("Average Price (on this page)").parentElement!;
    expect(within(average).getByText("$165.25")).toBeInTheDocument();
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
      paged([scaling], { totalCount: 30, totalPages: 3, hasNextPage: true })
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(lastQuery().page).toBe(2));
  });
});

describe("ActsList descriptions", () => {
  it("shows a short description in full, without Read more", async () => {
    await setup(paged([scaling]));
    expect(screen.getByText(scaling.description)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Read more" })).not.toBeInTheDocument();
  });

  it("cuts a long description and offers Read more", async () => {
    await setup(paged([crown]));
    expect(screen.getByText(`${"A".repeat(100)}...`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Read more" })).toBeInTheDocument();
  });

  it("shows the whole description when Read more is pressed", async () => {
    const { user } = await setup(paged([crown]));
    await user.click(screen.getByRole("button", { name: "Read more" }));
    expect(screen.getByText(longText)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
  });

  it("cuts the description again on Show less", async () => {
    const { user } = await setup(paged([crown]));
    await user.click(screen.getByRole("button", { name: "Read more" }));
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.getByText(`${"A".repeat(100)}...`)).toBeInTheDocument();
  });
});

describe("ActsList delete", () => {
  const deleteButton = (name: string) =>
    within(screen.getByText(name).closest("tr")!).getByRole("button", {
      name: /Delete/,
    });

  it("asks for confirmation naming the act", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user } = await setup();
    await user.click(deleteButton("Scaling"));
    expect(confirm).toHaveBeenCalledWith(
      'Delete act "Scaling"? This cannot be undone.'
    );
  });

  it("does not delete when the user cancels", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user } = await setup();
    await user.click(deleteButton("Scaling"));
    expect(deleteActData).not.toHaveBeenCalled();
  });

  it("deletes the act once confirmed, then reloads the list", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    deleteActData.mockResolvedValue("deleted" as never);
    const { user } = await setup();
    await user.click(deleteButton("Scaling"));
    await waitFor(() =>
      expect(deleteActData).toHaveBeenCalledWith({ params: { id: scaling._id } })
    );
    expect(await screen.findByText("Successfully deleted the act")).toBeInTheDocument();
    await waitFor(() => expect(getActsPaginated).toHaveBeenCalledTimes(2));
  });

  it("shows an error toast when the delete fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    deleteActData.mockRejectedValue(new Error("boom"));
    const { user } = await setup();
    await user.click(deleteButton("Scaling"));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });
});
