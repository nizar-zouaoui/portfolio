"use client";

import React from "react";

import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";

import TableBody from "./Components/TableBody";
import TablePager from "./Components/TableFooter";
import TableHeader from "./Components/TableHeader";
import { DataTableColumn } from "./DataTableColumnInterface";
import {
  showingLabel,
  Table,
  TableCard,
  TableCount,
  TableFooterBar,
  TableLoading,
  TableScroll,
  TableToolbar,
} from "./parts";
import EmptyState from "../EmptyState";
import SearchInput from "../forms/SearchInput";
import { type IconName } from "../Icon";
import { PatientList } from "../PatientCard";
import { useIsPhone } from "../../utils/useMediaQuery";

/** What a DataTable shows on a phone: one card per row, from the same items. */
export type DataTablePhoneProps<T> = {
  /**
   * The phone form (under 600px wide): one card per row in place of the
   * table (a PatientCard, or another `<li>` card). Without it the table
   * stays and scrolls sideways inside its card.
   */
  renderCard?: (item: T) => React.ReactNode;
  /** The label of the card list (default: the caption). */
  cardListLabel?: string;
  /** The row above the cards (PatientListBar: "Show archived" and the sort button). */
  phoneBar?: React.ReactNode;
};

export type DataTableViewProps<T> = DataTablePhoneProps<T> & {
  columns: DataTableColumn<T>[];
  /** The rows of this page; undefined before the first answer. */
  items?: T[];
  isLoading: boolean;
  keyExtractor: (item: T) => string;
  renderCell: (item: T, column: DataTableColumn<T>) => React.ReactNode;
  rowArchived?: (item: T) => boolean;
  sortField?: string;
  sortDirection?: SortDirection;
  onSort: (field: string) => void;
  /** The search of the toolbar, when shown. */
  search?: { value: string; onChange: (value: string) => void; label?: string };
  /** More of the toolbar, on the right ("Show archived"). */
  toolbar?: React.ReactNode;
  /** The table's name for screen readers ("Patients"). */
  caption?: string;
  /** The scroll box's name (default "{caption} table, scrolls sideways"). */
  scrollLabel?: string;
  /** The searched word: an empty answer then says `Nothing matches "<word>".` */
  keyword?: string;
  emptyStateMessage: React.ReactNode;
  emptyIcon?: IconName | React.ReactElement;
  emptyAction?: React.ReactNode;
  /** The words while loading (default "Loading data..."). */
  loadingLabel?: React.ReactNode;
  /** The pages: shown under the rows when there is more than one. */
  pages?: {
    page: number;
    currentPage: number;
    totalPages: number;
    totalCount?: number;
    hasPreviousPage: boolean;
    hasNextPage: boolean;
    onChange: (page: number) => void;
  };
  /** The noun of the count, singular and plural: "Showing 8 of 11 patients". */
  itemNoun?: readonly [string, string];
  className?: string;
};

/**
 * The table card that ControlledDataTable and UncontrolledDataTable render:
 * the toolbar, the table with its sortable header, the loading, empty and
 * no-match states under the header, and the footer with the count and the
 * pager. On a phone, with `renderCard`, the same items become a card list.
 */
const DataTableView = <T,>({
  columns,
  items,
  isLoading,
  keyExtractor,
  renderCell,
  rowArchived,
  sortField,
  sortDirection,
  onSort,
  search,
  toolbar,
  caption,
  scrollLabel,
  keyword,
  emptyStateMessage,
  emptyIcon,
  emptyAction,
  loadingLabel,
  pages,
  itemNoun,
  renderCard,
  cardListLabel,
  phoneBar,
  className,
}: DataTableViewProps<T>) => {
  const phone = useIsPhone() && renderCard !== undefined;
  const rows = items ?? [];
  const hasRows = !isLoading && rows.length > 0;

  const searchBox = search && (
    <SearchInput
      variant={phone ? "lg" : "toolbar"}
      label={search.label}
      value={search.value}
      onValueChange={search.onChange}
    />
  );
  const empty = !isLoading && rows.length === 0 && (
    <EmptyState
      compact
      live={Boolean(keyword)}
      icon={keyword ? "search" : emptyIcon}
      action={keyword ? undefined : emptyAction}
    >
      {keyword ? `Nothing matches "${keyword}".` : emptyStateMessage}
    </EmptyState>
  );
  const total = pages?.totalCount;
  const summary = itemNoun && total !== undefined ? showingLabel(rows.length, total, itemNoun) : undefined;
  const paged = Boolean(pages && pages.totalPages > 1);
  const footer =
    hasRows &&
    (pages && pages.totalPages > 1 ? (
      <TablePager
        page={pages.page}
        currentPage={pages.currentPage}
        totalPages={pages.totalPages}
        hasPreviousPage={pages.hasPreviousPage}
        hasNextPage={pages.hasNextPage}
        handlePageChange={pages.onChange}
        summary={summary}
        // On a phone the pager is centred under the cards (board f08-01-p).
        variant={phone ? "centred" : undefined}
      />
    ) : (
      summary && <TableCount>{summary}</TableCount>
    ));

  if (phone)
    return (
      <div className={className}>
        {searchBox}
        {phoneBar}
        {isLoading && (
          <TableCard>
            <TableLoading label={loadingLabel} />
          </TableCard>
        )}
        {empty}
        {hasRows && <PatientList aria-label={cardListLabel ?? caption}>{rows.map((item) => (
              <React.Fragment key={keyExtractor(item)}>{renderCard?.(item)}</React.Fragment>
            ))}</PatientList>}
        {footer}
      </div>
    );

  return (
    <TableCard className={className}>
      {(searchBox || toolbar) && (
        <TableToolbar>
          {searchBox}
          {toolbar}
        </TableToolbar>
      )}
      <TableScroll label={scrollLabel ?? `${caption ?? "Data"} table, scrolls sideways`}>
        <Table caption={caption}>
          <TableHeader<T> columns={columns} sortField={sortField} sortDirection={sortDirection} handleSortChange={onSort} />
          {hasRows && (
            <TableBody<T>
              columns={columns}
              items={rows}
              keyExtractor={keyExtractor}
              renderCell={renderCell}
              rowArchived={rowArchived}
            />
          )}
        </Table>
      </TableScroll>
      {isLoading && <TableLoading label={loadingLabel} />}
      {empty}
      {/* The pager draws its own footer line (its "footer" form). It is a size
          container, so inside the flex footer bar it would collapse and stack. */}
      {footer && (paged ? footer : <TableFooterBar>{footer}</TableFooterBar>)}
    </TableCard>
  );
};

export default DataTableView;
