import { useState } from "react";

import {
  PaginatedResult,
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ControlledDataTable from "./index";
import { SEARCH_DEBOUNCE_MS } from "./useControlledDataTable";
import { DataTableColumn } from "../DataTableColumnInterface";

type Row = { id: string; name: string; city: { name: string } };

const rows: Row[] = [
  { id: "1", name: "Ann O'Brien", city: { name: "Tunis" } },
  { id: "2", name: "Bob & <Co>", city: { name: "Sfax" } },
];

const columns: DataTableColumn<Row>[] = [
  { title: "Name", selector: "name", sortable: true },
  { title: "City", selector: "city.name" },
  { title: "Actions", cell: (row) => <button>Edit {row.id}</button> },
];

const page = (over: Partial<PaginatedResult<Row>> = {}): PaginatedResult<Row> => ({
  items: rows,
  currentPage: 2,
  totalCount: 2,
  totalPages: 5,
  hasNextPage: true,
  hasPreviousPage: true,
  ...over,
});

const baseQuery: PaginationQuery = {
  page: 2,
  limit: 10,
  "sort-field": "createdAt",
  "sort-direction": SortDirection.desc,
  keyword: "",
};

/** Holds the query state like a page does and exposes it to the test. */
const Harness = ({
  data = page(),
  isLoading = false,
  initial = baseQuery,
  onQuery,
  showSearch = true,
}: {
  data?: PaginatedResult<Row>;
  isLoading?: boolean;
  initial?: PaginationQuery;
  onQuery: (q: PaginationQuery) => void;
  showSearch?: boolean;
}) => {
  const [query, setQuery] = useState(initial);
  onQuery(query);
  return (
    <ControlledDataTable<Row>
      data={data}
      isLoading={isLoading}
      columns={columns}
      keyExtractor={(row) => row.id}
      query={query}
      setQuery={setQuery}
      showSearch={showSearch}
      title="Patients"
    />
  );
};

const setup = (props: Partial<Parameters<typeof Harness>[0]> = {}) => {
  const queries: PaginationQuery[] = [];
  const user = userEvent.setup({ delay: null });
  render(<Harness {...props} onQuery={(q) => queries.push(q)} />);
  return { user, last: () => queries[queries.length - 1], queries };
};

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

describe("ControlledDataTable rendering", () => {
  it("names the table by its title and shows one row per item", () => {
    setup();
    expect(screen.getByRole("table", { name: "Patients" })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("shows column titles as column headers", () => {
    setup();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Name",
      "City",
      "Actions",
    ]);
  });

  it("shows nested values through a dotted selector", () => {
    setup();
    expect(screen.getByRole("cell", { name: "Tunis" })).toBeInTheDocument();
  });

  it("renders the cell function of a column", () => {
    setup();
    expect(screen.getByRole("button", { name: "Edit 2" })).toBeInTheDocument();
  });

  it("shows special characters exactly as they are stored", () => {
    setup();
    expect(screen.getByRole("cell", { name: "Ann O'Brien" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Bob & <Co>" })).toBeInTheDocument();
  });

  it("does not interpret HTML in a cell", () => {
    setup({
      data: page({ items: [{ id: "9", name: "<b>bold</b>", city: { name: "x" } }] }),
    });
    expect(screen.getByRole("cell", { name: "<b>bold</b>" })).toBeInTheDocument();
    expect(document.querySelector("tbody b")).toBeNull();
  });

  it("sizes columns by their content, not by equal inline widths", () => {
    setup();
    for (const header of screen.getAllByRole("columnheader")) {
      expect(header.style.width).toBe("");
    }
  });

  it("shows the loading message and skeleton rows under the headers while loading", () => {
    setup({ isLoading: true });
    expect(screen.getByText("Loading data...")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(3);
    expect(screen.getAllByRole("row")).toHaveLength(1);
  });

  it("shows the empty state when there are no items", () => {
    setup({ data: page({ items: [] }) });
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(1);
  });

  it("shows the empty state's icon, sentence and action, and a no-match sentence for a search", () => {
    const { rerender } = render(
      <ControlledDataTable<Row>
        isLoading={false}
        columns={columns}
        keyExtractor={(r) => r.id}
        data={page({ items: [] })}
        query={baseQuery}
        setQuery={() => {}}
        emptyStateMessage="No patients yet."
        emptyAction={<a href="/patients/add">Add patient</a>}
      />
    );
    expect(screen.getByText("No patients yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add patient" })).toBeInTheDocument();

    rerender(
      <ControlledDataTable<Row>
        isLoading={false}
        columns={columns}
        keyExtractor={(r) => r.id}
        data={page({ items: [] })}
        query={{ ...baseQuery, keyword: "zz" }}
        setQuery={() => {}}
        emptyStateMessage="No patients yet."
        emptyAction={<a href="/patients/add">Add patient</a>}
      />
    );
    expect(screen.getByText('Nothing matches "zz".')).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add patient" })).not.toBeInTheDocument();
  });

  it("shows the empty state when there is no data yet", () => {
    const queries: PaginationQuery[] = [];
    render(
      <ControlledDataTable<Row>
        isLoading={false}
        columns={columns}
        keyExtractor={(r) => r.id}
        query={baseQuery}
        setQuery={() => queries.push(baseQuery)}
        emptyStateMessage="Nothing here"
      />
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });

  it("hides the search box unless asked", () => {
    setup({ showSearch: false });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("shows the page position in the footer", () => {
    setup();
    expect(screen.getByText("Page 2 of 5")).toBeInTheDocument();
  });

  it("puts the pager straight in the card, as its own footer", () => {
    // The pager is a size container: inside the flex footer bar it would
    // collapse to nothing and stack as on a phone.
    setup();
    const pager = screen.getByRole("navigation", { name: "Pages" });
    expect(pager).toHaveClass("dn-table-pager--footer");
    expect(pager.parentElement).toHaveClass("dn-table-card");
    expect(pager.closest(".dn-table-card__footer")).toBeNull();
  });
});

describe("ControlledDataTable pagination", () => {
  it("asks for the next page", async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(last().page).toBe(3);
  });

  it("asks for the previous page", async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(last().page).toBe(1);
  });

  it("disables Previous on the first page and Next on the last", () => {
    setup({ data: page({ hasPreviousPage: false, hasNextPage: false }) });
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});

describe("ControlledDataTable sorting", () => {
  it("sorts a new column ascending", async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(last()["sort-field"]).toBe("name");
    expect(last()["sort-direction"]).toBe("asc");
  });

  it("flips the direction when the same column is clicked again", async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole("button", { name: "Name" }));
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(last()["sort-field"]).toBe("name");
    expect(last()["sort-direction"]).toBe("desc");
  });

  it("starts ascending when another column was sorted descending", async () => {
    const { user, last } = setup({
      initial: { ...baseQuery, "sort-field": "other", "sort-direction": SortDirection.desc },
    });
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(last()["sort-direction"]).toBe("asc");
  });

  it("goes back to the first page when the sort changes", async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(last().page).toBe(1);
  });

  it("announces the sorted column through aria-sort", () => {
    setup({
      initial: { ...baseQuery, "sort-field": "name", "sort-direction": SortDirection.asc },
    });
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
      "aria-sort",
      "ascending"
    );
  });

  it("offers no sort button for a column that is not sortable", () => {
    setup();
    const header = screen.getByRole("columnheader", { name: "City" });
    expect(within(header).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("ControlledDataTable search", () => {
  it("does not change the query on mount", () => {
    const { queries } = setup();
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS * 2);
    });
    expect(queries).toHaveLength(1);
  });

  it("waits for the debounce before changing the keyword", async () => {
    const { user, last } = setup();
    await user.type(screen.getByRole("searchbox"), "ann");
    expect(last().keyword).toBe("");
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });
    expect(last().keyword).toBe("ann");
  });

  it("sends one query for a burst of typing", async () => {
    const { user, queries } = setup();
    const before = queries.length;
    await user.type(screen.getByRole("searchbox"), "abc");
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });
    expect(queries.slice(before).map((q) => q.keyword)).toEqual(["abc"]);
  });

  it("goes back to the first page when searching", async () => {
    const { user, last } = setup();
    await user.type(screen.getByRole("searchbox"), "ann");
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });
    expect(last().page).toBe(1);
  });

  it("keeps special characters in the keyword", async () => {
    const { user, last } = setup();
    await user.type(screen.getByRole("searchbox"), "O'Brien");
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });
    expect(last().keyword).toBe("O'Brien");
  });

  it("does not touch the page when typing is undone before the debounce ends", async () => {
    const { user, last } = setup();
    await user.type(screen.getByRole("searchbox"), "a");
    await user.clear(screen.getByRole("searchbox"));
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS * 2);
    });
    expect(last().page).toBe(2);
  });
});
