import {
  PaginatedResult,
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import UncontrolledDataTable from "./index";
import { SEARCH_DEBOUNCE_MS } from "../ControlledDataTable/useControlledDataTable";
import { DataTableColumn } from "../DataTableColumnInterface";

type Row = { id: string; name: string };

const columns: DataTableColumn<Row>[] = [
  { title: "Name", selector: "name", sortable: true },
];

const result = (
  items: Row[],
  over: Partial<PaginatedResult<Row>> = {}
): PaginatedResult<Row> => ({
  items,
  currentPage: 1,
  totalCount: items.length,
  totalPages: 3,
  hasNextPage: true,
  hasPreviousPage: false,
  ...over,
});

const renderTable = (
  fetchFunction: (q: PaginationQuery) => Promise<PaginatedResult<Row>>,
  props: { showSearch?: boolean; initialQuery?: PaginationQuery } = {}
) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <UncontrolledDataTable<Row>
        fetchFunction={fetchFunction}
        columns={columns}
        keyExtractor={(r) => r.id}
        {...props}
      />
    </QueryClientProvider>
  );
};

describe("UncontrolledDataTable", () => {
  it("shows a loading row until the first page arrives", async () => {
    renderTable(() => new Promise(() => {}));
    expect(await screen.findByText("Loading data...")).toBeInTheDocument();
  });

  it("fetches the first page with the default query and shows the rows", async () => {
    const fetchFunction = vi.fn().mockResolvedValue(
      result([{ id: "1", name: "Ann O'Brien" }])
    );
    renderTable(fetchFunction);
    expect(await screen.findByRole("cell", { name: "Ann O'Brien" })).toBeInTheDocument();
    expect(fetchFunction).toHaveBeenCalledTimes(1);
    expect(fetchFunction).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      "sort-direction": "asc",
      "sort-field": "createdAt",
      keyword: "",
    });
  });

  it("shows the empty message when there are no rows", async () => {
    renderTable(vi.fn().mockResolvedValue(result([])));
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
  });

  it("fetches the next page when Next is clicked", async () => {
    const fetchFunction = vi
      .fn()
      .mockResolvedValue(result([{ id: "1", name: "Ann" }]));
    renderTable(fetchFunction);
    await userEvent.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(fetchFunction).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      )
    );
  });

  it("sorts by a column and returns to the first page", async () => {
    const fetchFunction = vi
      .fn()
      .mockResolvedValue(result([{ id: "1", name: "Ann" }]));
    renderTable(fetchFunction, {
      initialQuery: { page: 3, limit: 10, "sort-field": "createdAt", "sort-direction": SortDirection.desc },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Name" }));
    await waitFor(() =>
      expect(fetchFunction).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, "sort-field": "name", "sort-direction": "asc" })
      )
    );
  });

  it("does not search on mount", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const fetchFunction = vi.fn().mockResolvedValue(result([{ id: "1", name: "Ann" }]));
      renderTable(fetchFunction, { showSearch: true });
      await screen.findByRole("cell", { name: "Ann" });
      await act(async () => {
        vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS * 2);
      });
      expect(fetchFunction).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fetches with the typed keyword after the debounce", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const fetchFunction = vi.fn().mockResolvedValue(result([{ id: "1", name: "Ann" }]));
      renderTable(fetchFunction, { showSearch: true });
      await screen.findByRole("cell", { name: "Ann" });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await user.type(screen.getByRole("searchbox"), "ann");
      await act(async () => {
        vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
      });
      await waitFor(() =>
        expect(fetchFunction).toHaveBeenLastCalledWith(
          expect.objectContaining({ keyword: "ann", page: 1 })
        )
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows no search box by default", async () => {
    renderTable(vi.fn().mockResolvedValue(result([])));
    await screen.findByText("Nothing here yet.");
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });
});
