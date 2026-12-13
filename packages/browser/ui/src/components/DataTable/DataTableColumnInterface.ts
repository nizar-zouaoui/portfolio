import type { TableColumnWidth } from "./parts";

export interface DataTableColumn<T> {
  /** The column's name ("Patient name"). An "Actions" column shows it to screen readers only. */
  title: string;
  selector?: KeyOfNestedObjectWithoutArray<T>;
  cell?: (item: T) => React.ReactNode;
  sortable?: boolean;
  /**
   * Extra classes of the column's header and cells. The old `cell-nowrap`
   * and `cell-text` are read as `nowrap` and dropped (deprecated).
   */
  className?: string;
  /** The cell that names the row (the patient, the time): `<th scope="row">`. */
  rowHeader?: boolean;
  /** The patients list's column widths. */
  width?: TableColumnWidth;
  /** The row actions column ("wide" for three actions). Default: a column titled "Actions" without a selector. */
  actions?: boolean | "wide";
  /** Keeps the cells on one line (dates, short values). */
  nowrap?: boolean;
  /** Aligns the cells to the top. */
  top?: boolean;
}
type Prev = [never, 0, 1, 2, 3, 4, 5, ...0[]];

type Join<K, P> = K extends string | number
  ? P extends string | number
    ? `${K}${"" extends P ? "" : "."}${P}`
    : never
  : never;

export type KeyOfNestedObject<T, D extends number = 3> = [D] extends [never]
  ? never
  : T extends object
    ? T extends Date
      ? ""
      : {
          [K in keyof T]: T[K] extends Array<unknown>
            ? K extends string
              ? `${K}`
              : ""
            : Join<K, KeyOfNestedObject<T[K], Prev[D]>>;
        }[keyof T]
    : "";

export type KeyOfNestedObjectWithoutArray<T, D extends number = 3> = [
  D,
] extends [never]
  ? never
  : T extends object
    ? {
        [K in keyof T]: Join<K, KeyOfNestedObject<T[K], Prev[D]>>;
      }[keyof T]
    : "";
