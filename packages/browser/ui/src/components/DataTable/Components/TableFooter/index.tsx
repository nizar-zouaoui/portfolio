import React from "react";

import Button from "../../../Button";

interface ITableFooterProps {
  currentPage: number;
  totalPages: number;
  page: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  handlePageChange: (page: number) => void;
}

/** The pager under a table: Previous, "page / pages", Next. */
const TableFooter: React.FC<ITableFooterProps> = ({
  handlePageChange,
  page,
  currentPage,
  totalPages,
  hasNextPage,
  hasPreviousPage,
}) => {
  return (
    <div className="flex items-center justify-center gap-4">
      <Button
        variant="outline"
        size="sm"
        onClick={() => handlePageChange(page - 1)}
        disabled={!hasPreviousPage}
      >
        Previous
      </Button>
      <span className="text-sm text-neutral-600 dark:text-neutral-300">
        {currentPage || 1} / {totalPages || 1}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => handlePageChange(page + 1)}
        disabled={!hasNextPage}
      >
        Next
      </Button>
    </div>
  );
};

export default TableFooter;
