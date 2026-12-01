import React from "react";

import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";

import useControlledDataTable from "./useControlledDataTable";
import TableBody from "../Components/TableBody";
import TableFooter from "../Components/TableFooter";
import TableHeader from "../Components/TableHeader";
import { DataTableColumn } from "../DataTableColumnInterface";
import EmptyState from "../../EmptyState";
import SearchInput from "../../forms/SearchInput";
import Icons from "../../Icons";

interface IControlledDataTableProps<T> {
  data?: PaginatedResult<T>;
  isLoading: boolean;
  columns: DataTableColumn<PaginatedResult<T>["items"][number]>[];
  keyExtractor: (item: PaginatedResult<T>["items"][number]) => string;
  showSearch?: boolean;
  setQuery: React.Dispatch<React.SetStateAction<PaginationQuery>>;
  query: PaginationQuery;
  title?: string;
  description?: string;
  /** The sentence of the empty table (a search with no match has its own). */
  emptyStateMessage?: string;
  /** The empty table's icon (default: an empty tray). */
  emptyIcon?: React.ReactNode;
  /** The empty table's one action, for example "Add patient". */
  emptyAction?: React.ReactNode;
  variant?: "default" | "bordered" | "striped";
}

const ControlledDataTable = <T,>({
  columns,
  data,
  isLoading,
  keyExtractor,
  setQuery,
  showSearch,
  query,
  title,
  description,
  emptyStateMessage = "Nothing here yet.",
  emptyIcon,
  emptyAction,
  variant = "default",
}: IControlledDataTableProps<T>) => {
  const {
    handlePageChange,
    handleSortChange,
    renderCell,
    searchTerm,
    setSearchTerm,
  } = useControlledDataTable<T>(setQuery);

  // `variant` is kept for callers; every table has one look.
  void variant;

  return (
    <div className="table-card flex flex-col">
      {/* Header Section */}
      {(title || description || showSearch) && (
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex-1">
              {title && (
                <h2 className="section-title">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {description}
                </p>
              )}
            </div>

            {showSearch && (
              <div className="w-full sm:w-80">
                <SearchInput
                  className="w-full"
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  placeholder="Search..."
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Table Section */}
      <div className="min-w-0 flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex flex-col items-center gap-3">
              <svg
                className="animate-spin h-8 w-8 text-primary-500"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Loading data...
              </p>
            </div>
          </div>
        ) : data?.items && data.items.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table">
              <TableHeader<T>
                columns={columns}
                sortField={query["sort-field"]}
                sortDirection={query["sort-direction"]}
                handleSortChange={handleSortChange}
              />
              <TableBody<T>
                columns={columns}
                items={data.items}
                isLoading={isLoading}
                keyExtractor={keyExtractor}
                renderCell={renderCell}
              />
            </table>
          </div>
        ) : (
          <EmptyState
            icon={query.keyword ? <Icons.Search size="lg" /> : emptyIcon}
            action={query.keyword ? undefined : emptyAction}
          >
            {query.keyword
              ? `Nothing matches "${query.keyword}".`
              : emptyStateMessage}
          </EmptyState>
        )}
      </div>

      {/* Footer Section */}
      {data && data.items && data.items.length > 0 && (
        <div className="border-t border-neutral-200 px-6 py-3 dark:border-neutral-700">
          <TableFooter
            currentPage={data.currentPage}
            handlePageChange={handlePageChange}
            page={query.page!}
            totalPages={data.totalPages}
            hasNextPage={data.hasNextPage}
            hasPreviousPage={data.hasPreviousPage}
          />
        </div>
      )}
    </div>
  );
};

export default ControlledDataTable;
