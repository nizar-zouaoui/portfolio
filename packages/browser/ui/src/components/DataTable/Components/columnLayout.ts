import { DataTableColumn } from "../DataTableColumnInterface";

/** The old layout classes of a column, now read as props. */
const OLD_CLASSES = new Set(["cell-nowrap", "cell-text"]);

/**
 * How a column is laid out: whether it is the actions column (a column
 * titled "Actions" without a selector, unless told otherwise), whether its
 * cells stay on one line (also the old `cell-nowrap` class), and the
 * page's extra classes without the old ones.
 */
export const columnLayout = <T>(column: DataTableColumn<T>) => {
  const given = (column.className ?? "").split(/\s+/).filter(Boolean);
  const actions = column.actions ?? (column.title === "Actions" && !column.selector);
  return {
    actions,
    nowrap: column.nowrap ?? given.includes("cell-nowrap"),
    className: given.filter((name) => !OLD_CLASSES.has(name)).join(" ") || undefined,
  };
};
