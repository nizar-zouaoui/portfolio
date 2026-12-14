import { DataTableColumn } from "../DataTableColumnInterface";

/**
 * How a column is laid out: whether it is the actions column (a column
 * titled "Actions" without a selector, unless told otherwise), whether its
 * cells stay on one line, and the page's extra classes.
 */
export const columnLayout = <T>(column: DataTableColumn<T>) => {
  const actions = column.actions ?? (column.title === "Actions" && !column.selector);
  return {
    actions,
    nowrap: column.nowrap ?? false,
    className: column.className?.trim() || undefined,
  };
};
