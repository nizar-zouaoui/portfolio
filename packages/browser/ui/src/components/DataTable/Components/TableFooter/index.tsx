import React from "react";

import { cx } from "../../../../utils/classNames";
import Button from "../../../Button";
import Icon from "../../../Icon";

export interface ITablePagerProps {
  /** The page on show (from the API; 0 when nothing matches). */
  currentPage: number;
  totalPages: number;
  /** The page asked for: Previous asks `page - 1`, Next `page + 1`. */
  page: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  handlePageChange: (page: number) => void;
  /** "Showing 8 of 11 patients", on the left (see `showingLabel`). */
  summary?: React.ReactNode;
  /** footer (default: a line above, inside a table card) or centred (a list without a card). */
  variant?: "footer" | "centred";
  /**
   * The `nav` landmark (default). Set false when the page already wraps the
   * pager in its own `<nav aria-label="Pages">`: the pager is then a plain block.
   */
  nav?: boolean;
  className?: string;
  /** Classes of the two buttons (`is-focus`, `is-hover`). */
  previousClassName?: string;
  nextClassName?: string;
}

/**
 * Previous, "Page 1 of 2" and Next under a list split into pages
 * (`dn-table-pager`), with the summary on the left. On a phone (under 600px
 * of its own width) the summary goes above and the buttons share the width.
 */
const TablePager: React.FC<ITablePagerProps> = ({
  handlePageChange,
  page,
  currentPage,
  totalPages,
  hasNextPage,
  hasPreviousPage,
  summary,
  variant = "footer",
  nav = true,
  className,
  previousClassName,
  nextClassName,
}) => {
  const Tag = nav ? "nav" : "div";
  return (
    <Tag
      className={cx("dn-table-pager", `dn-table-pager--${variant}`, className)}
      aria-label={nav ? "Pages" : undefined}
    >
      <div className="dn-table-pager__bar">
        {summary !== undefined && summary !== null && summary !== "" && (
          <span className="dn-table-pager__summary">{summary}</span>
        )}
        <div className="dn-table-pager__controls">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon="chevron-left"
            className={previousClassName}
            onClick={() => handlePageChange(page - 1)}
            disabled={!hasPreviousPage}
          >
            Previous
          </Button>
          <span className="dn-table-pager__page">
            {`Page ${currentPage || 1} of ${totalPages || 1}`}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            rightIcon={<Icon name="chevron-right" />}
            className={nextClassName}
            onClick={() => handlePageChange(page + 1)}
            disabled={!hasNextPage}
          >
            Next
          </Button>
        </div>
      </div>
    </Tag>
  );
};

export default TablePager;
