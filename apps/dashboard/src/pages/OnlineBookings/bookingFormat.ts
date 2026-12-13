/**
 * Formatting for the Online bookings page: times in the practice's time zone
 * with `Intl` only (no date library in the browser).
 */
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  APPOINTMENT_STATUS_LABELS,
  formatBirthDate as sharedBirthDate,
  formatDateTime,
} from "@nizar-repo/ui";

/** The shared status words (Booked, Completed, Cancelled, No-show). */
export const STATUS_LABELS: Record<APPOINTMENT_STATUS, string> =
  APPOINTMENT_STATUS_LABELS;

/** The filter choices: every status, or all. */
export const STATUS_FILTERS: {
  value: "" | APPOINTMENT_STATUS;
  label: string;
}[] = [
  { value: "", label: "All" },
  ...Object.values(APPOINTMENT_STATUS).map((value) => ({
    value,
    label: STATUS_LABELS[value],
  })),
];

/** Rows per page. */
export const ONLINE_BOOKINGS_PAGE_SIZE = 20;

/** "Tue 1 Dec 2026, 09:30" in `timeZone` (the browser's own zone when not known). */
export const formatBookingTime = (iso: string, timeZone?: string) => formatDateTime(iso, timeZone);

/** "17 Apr 1990": a calendar date "YYYY-MM-DD" as it is (no zone involved). */
export const formatBirthDate = (date: string | undefined) => sharedBirthDate(date);

export const telHref = (phone: string) =>
  `tel:${phone.replace(/[^0-9+]/g, "")}`;

/** "30 minutes", "1 hour", "1 hour 30 minutes": the length of a booking. */
export const bookingLength = (startsAt: string, endsAt: string) => {
  const minutes = Math.round(
    (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000,
  );
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourText = hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "";
  const minuteText = rest ? `${rest} ${rest === 1 ? "minute" : "minutes"}` : "";
  return [hourText, minuteText].filter(Boolean).join(" ") || "0 minutes";
};
