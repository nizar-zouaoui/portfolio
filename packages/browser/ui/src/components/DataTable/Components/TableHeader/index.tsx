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
  // Equal widths by inline style: Tailwind cannot generate a class built at
  // run time (`w-${width}`).
  const width = `${100 / columns.length}%`;

  return (
    <thead>
      <tr className="bg-gray-100 dark:bg-gray-800">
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
              style={{ width }}
              aria-sort={column.sortable ? (ariaSort ?? "none") : undefined}
              className="p-3 border border-gray-200 dark:border-gray-700 text-left text-gray-600 dark:text-gray-300"
            >
              {column.sortable ? (
                <button
                  type="button"
                  className="flex w-full items-center justify-between cursor-pointer"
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
