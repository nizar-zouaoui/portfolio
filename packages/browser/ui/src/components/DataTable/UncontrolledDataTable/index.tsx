"use client";

import React from "react";

import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";

import useDataTable from "./useDataTable";
import { DataTableColumn } from "../DataTableColumnInterface";
import DataTableView, { type DataTablePhoneProps } from "../DataTableView";
import { type IconName } from "../../Icon";

type Row<T> = PaginatedResult<T>["items"][number];

interface DataTableProps<T> extends DataTablePhoneProps<Row<T>> {
  fetchFunction: (query: PaginationQuery) => Promise<PaginatedResult<T>>;
  columns: DataTableColumn<Row<T>>[];
  keyExtractor: (item: Row<T>) => string;
  showSearch?: boolean;
  /** The search's name, also its placeholder ("Search patients"). Default: the old "Search input". */
  searchLabel?: string;
  initialQuery?: PaginationQuery;
  /** The table's name for screen readers (its caption). */
  title?: string;
  scrollLabel?: string;
  toolbar?: React.ReactNode;
  emptyStateMessage?: string;
  emptyIcon?: IconName | React.ReactElement;
  emptyAction?: React.ReactNode;
  itemNoun?: readonly [string, string];
  rowArchived?: (item: Row<T>) => boolean;
  className?: string;
}

/**
 * A table card that fetches its own pages (`fetchFunction`, through React
 * Query) and keeps its own query: sort, page and search.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- `{}` (any non-nullish row) is the intended constraint; `object` would reject rows that callers type differently.
const DataTable = <T extends {}>({
  fetchFunction,
  columns,
  keyExtractor,
  showSearch = false,
  searchLabel,
  initialQuery,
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
}: DataTableProps<T>) => {
  const { data, isLoading, query, searchTerm, setSearchTerm, handlePageChange, handleSortChange, renderCell } =
    useDataTable(fetchFunction, initialQuery);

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

export default DataTable;
