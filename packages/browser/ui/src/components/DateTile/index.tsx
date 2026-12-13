import React from "react";

import { formatDateWithWeekday } from "../../format";
import { cx } from "../../utils/classNames";

type DateTileProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** The date to show: its short weekday, day and month are taken from it. */
  date?: Date | string | number;
  /** The zone `date` is read in (the practice's); the browser's when left out. */
  timeZone?: string;
  /** The three lines given directly ("Tue", "15", "Dec"): they win over `date`. */
  weekday?: string;
  day?: string | number;
  month?: string;
  /** `span` (default, inside a line of text) or `div`. */
  as?: "span" | "div";
};

/** Short weekday, day and month of a date: ["Tue", "15", "Dec"]. */
export const dateTileParts = (date: Date | string | number, timeZone?: string) => {
  const [weekday = "", day = "", month = ""] = formatDateWithWeekday(date, timeZone).split(" ");
  return { weekday, day, month };
};

/**
 * The square date tile of the patient's appointment card (`dn-date-tile`):
 * weekday, day and month in three lines. Decorative (`aria-hidden`): the card
 * writes the full date beside it.
 */
const DateTile = ({ date, timeZone, weekday, day, month, as = "span", className, ...rest }: DateTileProps) => {
  const fromDate = date !== undefined ? dateTileParts(date, timeZone) : undefined;
  const Tag = as;
  return (
    <Tag className={cx("dn-date-tile", className)} aria-hidden="true" {...rest}>
      <span className="dn-date-tile__weekday">{weekday ?? fromDate?.weekday}</span>
      <span className="dn-date-tile__day">{day ?? fromDate?.day}</span>
      <span className="dn-date-tile__month">{month ?? fromDate?.month}</span>
    </Tag>
  );
};

export default DateTile;
