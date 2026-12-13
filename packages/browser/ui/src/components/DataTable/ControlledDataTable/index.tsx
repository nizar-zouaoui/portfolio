import React from "react";

import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";

import useControlledDataTable from "./useControlledDataTable";
import { DataTableColumn } from "../DataTableColumnInterface";
import DataTableView, { type DataTablePhoneProps } from "../DataTableView";
import { type IconName } from "../../Icon";

type Row<T> = PaginatedResult<T>["items"][number];

export interface IControlledDataTableProps<T> extends DataTablePhoneProps<Row<T>> {
  data?: PaginatedResult<T>;
  isLoading: boolean;
  columns: DataTableColumn<Row<T>>[];
  keyExtractor: (item: Row<T>) => string;
  /** The search in the toolbar. */
  showSearch?: boolean;
  /** The search's name, also its placeholder ("Search patients"). Default: the old "Search input". */
  searchLabel?: string;
  setQuery: React.Dispatch<React.SetStateAction<PaginationQuery>>;
  query: PaginationQuery;
  /** The table's name for screen readers (its caption: "Patients"). */
  title?: string;
  /** @deprecated The table card has no visible title or description: put them in the PageHeader. */
  description?: string;
  /** The scroll box's name (default "{title} table, scrolls sideways"). */
  scrollLabel?: string;
  /** More of the toolbar, on the right of the search ("Show archived"). */
  toolbar?: React.ReactNode;
  /** The sentence of the empty table (a search with no match has its own). */
  emptyStateMessage?: string;
  /** The empty table's icon: a name of the set or an icon element. */
  emptyIcon?: IconName | React.ReactElement;
  /** The empty table's one action, for example "Add patient". */
  emptyAction?: React.ReactNode;
  /** The noun of the count: ["patient", "patients"] gives "Showing 8 of 11 patients". */
  itemNoun?: readonly [string, string];
  /** Archived rows (`dn-table__row--archived`: a muted avatar). */
  rowArchived?: (item: Row<T>) => boolean;
  /** @deprecated Every table has one look. */
  variant?: "default" | "bordered" | "striped";
  className?: string;
}

/**
 * A table card whose data and query live in the page (`dn-table-card`): the
 * page fetches with `query` and passes `data`; the table changes the query
 * (sort, page, search after a short pause). On a phone, with `renderCard`,
 * the rows become cards.
 */
const ControlledDataTable = <T,>({
  columns,
  data,
  isLoading,
  keyExtractor,
  setQuery,
  showSearch,
  searchLabel,
  query,
  title,
  scrollLabel,
  toolbar,
  emptyStateMessage = "Nothing here yet.",
  emptyIcon,
  emptyAction,
  itemNoun,
  rowArchived,
  renderCard,
  cardListLabel,
  phoneBar,
  className,
}: IControlledDataTableProps<T>) => {
  const { handlePageChange, handleSortChange, renderCell, searchTerm, setSearchTerm } =
    useControlledDataTable<Row<T>>(setQuery);

  return (
    <DataTableView<Row<T>>
      columns={columns}
      items={data?.items}
      isLoading={isLoading}
      keyExtractor={keyExtractor}
      renderCell={renderCell}
      rowArchived={rowArchived}
      sortField={query["sort-field"]}
      sortDirection={query["sort-direction"]}
      onSort={handleSortChange}
      search={showSearch ? { value: searchTerm, onChange: setSearchTerm, label: searchLabel } : undefined}
      toolbar={toolbar}
      caption={title}
      scrollLabel={scrollLabel}
      keyword={query.keyword}
      emptyStateMessage={emptyStateMessage}
      emptyIcon={emptyIcon}
      emptyAction={emptyAction}
      itemNoun={itemNoun}
      pages={
        data
          ? {
              page: query.page ?? data.currentPage,
              currentPage: data.currentPage,
              totalPages: data.totalPages,
              totalCount: data.totalCount,
              hasPreviousPage: data.hasPreviousPage,
              hasNextPage: data.hasNextPage,
              onChange: handlePageChange,
            }
          : undefined
      }
      renderCard={renderCard}
      cardListLabel={cardListLabel}
      phoneBar={phoneBar}
      className={className}
    />
  );
};

export default ControlledDataTable;
