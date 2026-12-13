import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";

import { columnLayout } from "../columnLayout";
import { DataTableColumn } from "../../DataTableColumnInterface";
import { TableHead, TableHeadCell } from "../../parts";

interface ITableHeader<T> {
  columns: DataTableColumn<T>[];
  sortField?: string;
  sortDirection?: SortDirection;
  handleSortChange: (field: string) => void;
}

/** The header row of a DataTable: a sort button in each sortable column, `aria-sort` on its `<th>`. */
const TableHeader = <T,>({ sortField, sortDirection, columns, handleSortChange }: ITableHeader<T>) => (
  <TableHead>
    {columns.map((column, index) => {
      const layout = columnLayout(column);
      const isSorted = column.sortable && sortField === column.selector;
      const sort = !column.sortable
        ? undefined
        : !isSorted
          ? "none"
          : sortDirection === SortDirection.asc
            ? "ascending"
            : "descending";
      return (
        <TableHeadCell
          key={index}
          sort={sort}
          onSort={column.sortable ? () => handleSortChange(String(column.selector)) : undefined}
          width={column.width}
          actions={layout.actions}
          className={layout.className}
        >
          {column.title}
        </TableHeadCell>
      );
    })}
  </TableHead>
);

export default TableHeader;
