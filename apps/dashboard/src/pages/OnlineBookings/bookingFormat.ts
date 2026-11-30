/**
 * Formatting for the Online bookings page: times in the practice's time zone
 * with `Intl` only (no date library in the browser).
 */
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";

export const STATUS_LABELS: Record<APPOINTMENT_STATUS, string> = {
  [APPOINTMENT_STATUS.BOOKED]: "Booked",
  [APPOINTMENT_STATUS.CANCELLED]: "Cancelled",
  [APPOINTMENT_STATUS.COMPLETED]: "Completed",
  [APPOINTMENT_STATUS.NO_SHOW]: "Missed",
};

/** The filter choices: every status, or all. */
export const STATUS_FILTERS: { value: "" | APPOINTMENT_STATUS; label: string }[] = [
  { value: "", label: "All" },
  ...Object.values(APPOINTMENT_STATUS).map((value) => ({ value, label: STATUS_LABELS[value] })),
];

/** Rows per page. */
export const ONLINE_BOOKINGS_PAGE_SIZE = 20;

/** "Tue 1 Dec 2026, 09:30" in `timeZone` (the browser's own zone when not known). */
export const formatBookingTime = (iso: string, timeZone?: string) => {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      ...(timeZone && { timeZone }),
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

/** "17/04/1990": a calendar date "YYYY-MM-DD" as it is (no zone involved). */
export const formatBirthDate = (date: string | undefined) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : (date ?? "");
};

export const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;
