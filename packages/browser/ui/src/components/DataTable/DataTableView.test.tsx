import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DataTableColumn } from "./DataTableColumnInterface";
import DataTableView, { type DataTableViewProps } from "./DataTableView";
import PatientCard from "../PatientCard";

type Row = { id: string; name: string; phone: string };

const rows: Row[] = [
  { id: "1", name: "Leila Trabelsi", phone: "21 234 567" },
  { id: "2", name: "Karim Mansour", phone: "22 345 678" },
];
const columns: DataTableColumn<Row>[] = [
  { title: "Patient name", selector: "name", rowHeader: true },
  { title: "Phone", selector: "phone" },
];

const view = (props: Pick<Partial<DataTableViewProps<Row>>, "items" | "keyword" | "itemNoun" | "pages"> = {}) =>
  render(
    <DataTableView<Row>
      columns={columns}
      items={rows}
      isLoading={false}
      keyExtractor={(row) => row.id}
      renderCell={(item, column) => (column.selector ? String(item[column.selector as keyof Row]) : null)}
      caption="Patients"
      renderCard={(row) => <PatientCard name={row.name} phone={row.phone} nameHref={`/patients/${row.id}`} />}
      cardListLabel="Patients"
      emptyStateMessage="No patients yet."
      onSort={vi.fn()}
      {...props}
    />,
  );

/** Makes `matchMedia` answer the phone query. */
const asPhone = (phone: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: phone,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) satisfies MediaQueryList,
  );

afterEach(() => vi.unstubAllGlobals());

describe("DataTableView", () => {
  it("draws a table with a row header per row on a desktop", () => {
    asPhone(false);
    view();
    const table = screen.getByRole("table", { name: "Patients" });
    expect(within(table).getByRole("rowheader", { name: "Leila Trabelsi" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Patients" })).not.toBeInTheDocument();
  });

  it("draws the same items as a card list on a phone", () => {
    asPhone(true);
    view();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Patients" });
    expect(list).toHaveClass("dn-patient-list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByRole("link", { name: "Karim Mansour" })).toHaveAttribute("href", "/patients/2");
  });

  it("says nothing matches a search, as a status", () => {
    asPhone(false);
    view({ items: [], keyword: "Hamza" });
    expect(screen.getByRole("status")).toHaveTextContent('Nothing matches "Hamza".');
  });

  it("counts the rows when it knows their noun", () => {
    asPhone(false);
    view({
      itemNoun: ["patient", "patients"],
      pages: {
        page: 1,
        currentPage: 1,
        totalPages: 1,
        totalCount: 2,
        hasPreviousPage: false,
        hasNextPage: false,
        onChange: vi.fn(),
      },
    });
    expect(screen.getByText("Showing 2 of 2 patients")).toBeInTheDocument();
  });
});
