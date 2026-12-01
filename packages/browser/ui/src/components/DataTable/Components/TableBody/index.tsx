import React from "react";

import { DataTableColumn } from "../../DataTableColumnInterface";
import EmptyState from "../../../EmptyState";

interface ITableBody<T> {
  isLoading: boolean;
  items: T[];
  columns: DataTableColumn<T>[];
  keyExtractor: (item: T) => string;
  renderCell: (item: T, column: DataTableColumn<T>) => React.ReactNode;
}

const TableBody = <T,>({
  isLoading,
  items,
  columns,
  keyExtractor,
  renderCell,
}: ITableBody<T>) => {
  return (
    <tbody>
      {isLoading ? (
        <tr>
          <td
            colSpan={columns.length}
            className="py-8 text-center text-neutral-600 dark:text-neutral-300"
          >
            Loading...
          </td>
        </tr>
      ) : items.length > 0 ? (
        items.map((item) => (
          <tr key={keyExtractor(item)}>
            {columns.map((column, colIndex) => {
              return (
                <td key={colIndex} className={column.className}>
                  {renderCell(item, column)}
                </td>
              );
            })}
          </tr>
        ))
      ) : (
        <tr>
          <td colSpan={columns.length}>
            <EmptyState compact>Nothing here yet.</EmptyState>
          </td>
        </tr>
      )}
    </tbody>
  );
};

export default TableBody;
