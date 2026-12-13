/**
 * The parts of the table card (`dn-table-card`, `dn-table`), as the DataTable
 * guideline names them. ControlledDataTable and UncontrolledDataTable are
 * built from them; a page that needs a table of its own (Online bookings)
 * composes them directly.
 */
import React from "react";

import Icon, { type IconName } from "../Icon";
import { LoaderInline, SkeletonRow } from "../Loader";
import { cx } from "../../utils/classNames";

type DivProps = React.HTMLAttributes<HTMLDivElement>;
type SpanProps = React.HTMLAttributes<HTMLSpanElement>;

/** The card around a table: surface, edge, radius 14; clips its children. */
export const TableCard = ({ className, ...rest }: DivProps) => <div className={cx("dn-table-card", className)} {...rest} />;

/** The toolbar on top of the card: the search on the left, a switch on the right. */
export const TableToolbar = ({ className, ...rest }: DivProps) => (
  <div className={cx("dn-table-card__toolbar", className)} {...rest} />
);

/** The box that scrolls the table sideways: a focusable, labelled region. */
export const TableScroll = ({ label, className, ...rest }: DivProps & { label: string }) => (
  // A scrolling region is focusable so the keyboard can scroll it (the guideline's rule).
  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scroll box takes focus so a keyboard can scroll it sideways.
  <div className={cx("dn-table-card__scroll", className)} role="region" aria-label={label} tabIndex={0} {...rest} />
);

/** The `<table>` with its caption, read by screen readers only. */
export const Table = ({
  caption,
  className,
  children,
  ...rest
}: React.TableHTMLAttributes<HTMLTableElement> & { caption?: React.ReactNode }) => (
  <table className={cx("dn-table", className)} {...rest}>
    {caption !== undefined && caption !== null && caption !== "" && <caption className="dn-sr-only">{caption}</caption>}
    {children}
  </table>
);

/** The header row: `<thead><tr>` holding TableHeadCells. */
export const TableHead = ({ children, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <thead {...rest}>
    <tr>{children}</tr>
  </thead>
);

export type SortState = "ascending" | "descending" | "none";
/** The column widths of the patients list. */
export type TableColumnWidth = "name" | "contact" | "date";

export type TableHeadCellProps = Omit<React.ThHTMLAttributes<HTMLTableCellElement>, "scope"> & {
  /** A sortable column: its state (`aria-sort`) and a sort button. */
  sort?: SortState;
  onSort?: () => void;
  /** Classes of the sort button (`is-hover`, `is-pressed`, `is-focus`). */
  sortClassName?: string;
  /** The patients list's column widths (`dn-table__head--name`, ...). */
  width?: TableColumnWidth;
  /** The actions column: right-aligned, its title read by screen readers only ("Actions"); "wide" for three actions. */
  actions?: boolean | "wide";
};

const SORT_ICON: Record<SortState, { name: IconName; bold: boolean }> = {
  ascending: { name: "arrow-up", bold: true },
  // The same arrow, turned over by the stylesheet.
  descending: { name: "arrow-up", bold: true },
  none: { name: "arrows-up-down", bold: false },
};

/** A column header (`<th scope="col">`): the title, a sort button, or the hidden "Actions". */
export const TableHeadCell = ({
  sort,
  onSort,
  sortClassName,
  width,
  actions,
  className,
  children,
  ...rest
}: TableHeadCellProps) => (
  <th
    scope="col"
    className={cx(
      "dn-table__head",
      width && `dn-table__head--${width}`,
      actions && "dn-table__head--actions",
      actions === "wide" && "dn-table__head--actions-wide",
      className,
    )}
    aria-sort={sort}
    {...rest}
  >
    {sort ? (
      <button type="button" className={cx("dn-table__sort", sortClassName)} onClick={onSort}>
        {children}
        <Icon name={SORT_ICON[sort].name} bold={SORT_ICON[sort].bold} className="dn-table__sort-icon" />
      </button>
    ) : actions ? (
      <span className="dn-sr-only">{children ?? "Actions"}</span>
    ) : (
      children
    )}
  </th>
);

/** A body row; `archived` mutes its avatar. */
export const TableRow = ({
  archived = false,
  className,
  ...rest
}: React.HTMLAttributes<HTMLTableRowElement> & { archived?: boolean }) => (
  <tr className={cx("dn-table__row", archived && "dn-table__row--archived", className)} {...rest} />
);

export type TableCellProps = Omit<React.TdHTMLAttributes<HTMLTableCellElement>, "scope"> & {
  /** The cell that names the row (the patient, the time): `<th scope="row">`. */
  rowHeader?: boolean;
  nowrap?: boolean;
  top?: boolean;
  /** The actions cell, right-aligned. */
  actions?: boolean;
};

/** A body cell (`dn-table__cell`). */
export const TableCell = ({ rowHeader = false, nowrap, top, actions, className, ...rest }: TableCellProps) => {
  const classes = cx(
    "dn-table__cell",
    actions && "dn-table__cell--actions",
    nowrap && "dn-table__cell--nowrap",
    top && "dn-table__cell--top",
    className,
  );
  return rowHeader ? <th scope="row" className={classes} {...rest} /> : <td className={classes} {...rest} />;
};

/** The row actions: quiet and destructive quiet sm Buttons, words only. */
export const TableActions = ({ className, ...rest }: DivProps) => (
  <div className={cx("dn-table__actions", className)} {...rest} />
);

/** The row's name as a link (bold 15px). Pass the router link as `as`. */
export const TableName = <C extends React.ElementType = "a">({
  as,
  className,
  ...rest
}: { as?: C; className?: string } & Omit<React.ComponentPropsWithoutRef<C>, "as" | "className">) => {
  const Component: React.ElementType = as ?? "a";
  return <Component className={cx("dn-table__name", className)} {...rest} />;
};

/** Lines stacked in a cell (phone over email). */
export const TableStack = ({ className, ...rest }: SpanProps) => <span className={cx("dn-table__stack", className)} {...rest} />;

/** A contact line with its 16px icon; `sub` is the smaller second line. */
export const TableLine = ({
  icon,
  sub = false,
  className,
  children,
  ...rest
}: SpanProps & { icon?: IconName; sub?: boolean }) => (
  <span className={cx("dn-table__line", sub && "dn-table__line--sub", className)} {...rest}>
    {icon && <Icon name={icon} />}
    {children}
  </span>
);

/** The first line of a two-line cell (`bold` for the row's time or name). */
export const TablePrimary = ({ bold = false, className, ...rest }: SpanProps & { bold?: boolean }) => (
  <span className={cx("dn-table__primary", bold && "dn-table__primary--bold", className)} {...rest} />
);

/** The second, quieter line ("Age: 35 years", "30 minutes"). */
export const TableSecondary = ({ className, ...rest }: SpanProps) => (
  <span className={cx("dn-table__secondary", className)} {...rest} />
);

/** A note that wraps in a 160 to 280px column. */
export const TableText = ({ className, ...rest }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cx("dn-table__text", className)} {...rest} />
);

/** The card's footer: the count on the left, TablePager on the right. */
export const TableFooterBar = ({ className, ...rest }: DivProps) => (
  <div className={cx("dn-table-card__footer", className)} {...rest} />
);

/** "Showing 8 of 11 patients". */
export const TableCount = ({ className, ...rest }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cx("dn-table-card__count", className)} {...rest} />
);

/** "Showing {shown} of {total} {noun}": the noun in the singular for a total of one. */
export const showingLabel = (shown: number, total: number, noun: readonly [string, string]) =>
  `Showing ${shown} of ${total} ${total === 1 ? noun[0] : noun[1]}`;

const BONES: [string, string][] = [
  ["dn-table-card__bone--long", "dn-table-card__bone--mid"],
  ["dn-table-card__bone--mid", "dn-table-card__bone--long"],
  ["dn-table-card__bone--long", "dn-table-card__bone--short"],
];

/**
 * The loading state under the header: the status line ("Loading data...")
 * and three skeleton rows, hidden from screen readers.
 */
export const TableLoading = ({ label = "Loading data..." }: { label?: React.ReactNode }) => (
  <>
    <div className="dn-table-card__loading">
      <LoaderInline>{label}</LoaderInline>
    </div>
    {BONES.map((widths, index) => (
      <SkeletonRow key={index} widths={widths} aria-hidden="true" />
    ))}
  </>
);
