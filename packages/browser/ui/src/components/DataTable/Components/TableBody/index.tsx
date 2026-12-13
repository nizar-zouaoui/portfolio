import React from "react";

import { columnLayout } from "../columnLayout";
import { DataTableColumn } from "../../DataTableColumnInterface";
import { TableCell, TableRow } from "../../parts";

interface ITableBody<T> {
  items: T[];
  columns: DataTableColumn<T>[];
  keyExtractor: (item: T) => string;
  renderCell: (item: T, column: DataTableColumn<T>) => React.ReactNode;
  /** A row's own classes (`dn-table__row--archived` through `archived`). */
  rowArchived?: (item: T) => boolean;
}

/** The rows of a DataTable: one TableRow per item, one TableCell per column. */
const TableBody = <T,>({ items, columns, keyExtractor, renderCell, rowArchived }: ITableBody<T>) => (
  <tbody>
    {items.map((item) => (
      <TableRow key={keyExtractor(item)} archived={rowArchived?.(item)}>
        {columns.map((column, index) => {
          const layout = columnLayout(column);
          return (
            <TableCell
              key={index}
              rowHeader={column.rowHeader}
              actions={Boolean(layout.actions)}
              nowrap={layout.nowrap}
              top={column.top}
              className={layout.className}
            >
              {renderCell(item, column)}
            </TableCell>
          );
        })}
      </TableRow>
    ))}
  </tbody>
);

export default TableBody;
