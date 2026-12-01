import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";

import { DataTableColumn } from "../../DataTableColumnInterface";
import Icons from "../../../Icons";

interface ITableHeader<T> {
  columns: DataTableColumn<T>[];
  sortField?: string;
  sortDirection?: SortDirection;
  handleSortChange: (field: string) => void;
}

const TableHeader = <T,>({
  sortField,
  sortDirection,
  columns,
  handleSortChange,
}: ITableHeader<T>) => {
  return (
    <thead>
      <tr>
        {columns.map((column, index) => {
          const isSorted = column.sortable && sortField === column.selector;
          const ariaSort = !isSorted
            ? undefined
            : sortDirection === SortDirection.asc
              ? "ascending"
              : "descending";

          return (
            <th
              key={index}
              scope="col"
              aria-sort={column.sortable ? (ariaSort ?? "none") : undefined}
              className={column.className}
            >
              {column.sortable ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-sm uppercase tracking-wide hover:text-neutral-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:text-white"
                  onClick={() => handleSortChange(column.selector as string)}
                >
                  {column.title}
                  {isSorted &&
                    (sortDirection === SortDirection.asc ? (
                      <Icons.ArrowUp className="w-3 h-3" />
                    ) : (
                      <Icons.ArrowDown className="w-3 h-3" />
                    ))}
                </button>
              ) : (
                column.title
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
};

export default TableHeader;
