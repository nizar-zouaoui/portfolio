import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { APPOINTMENT_STATUS_LABELS } from "@nizar-repo/ui";

/**
 * How each status reads on the Calendar (shown as text, never by colour
 * alone): the shared wording. The colours below follow the shared badges
 * (Booked blue, Completed green, No-show amber, Cancelled grey).
 */
export const CALENDAR_STATUS_LABELS: Record<APPOINTMENT_STATUS, string> =
  APPOINTMENT_STATUS_LABELS;

/** The order of the legend. */
export const LEGEND_STATUSES = [
  APPOINTMENT_STATUS.BOOKED,
  APPOINTMENT_STATUS.COMPLETED,
  APPOINTMENT_STATUS.NO_SHOW,
  APPOINTMENT_STATUS.CANCELLED,
] as const;

/** The block's colours of each status, in light and dark mode. */
export const STATUS_BLOCK_CLASSES: Record<APPOINTMENT_STATUS, string> = {
  [APPOINTMENT_STATUS.BOOKED]:
    "bg-primary-100 border-primary-600 text-primary-950 dark:bg-primary-900 dark:border-primary-300 dark:text-primary-50",
  [APPOINTMENT_STATUS.COMPLETED]:
    "bg-success-100 border-success-700 text-success-950 dark:bg-success-900 dark:border-success-300 dark:text-success-50",
  [APPOINTMENT_STATUS.NO_SHOW]:
    "bg-warning-100 border-warning-600 text-warning-950 dark:bg-warning-900 dark:border-warning-300 dark:text-warning-50",
  [APPOINTMENT_STATUS.CANCELLED]:
    "bg-neutral-100 border-neutral-400 text-neutral-700 opacity-70 dark:bg-neutral-700 dark:border-neutral-400 dark:text-neutral-200",
};

/** The legend's swatch of each status. */
export const STATUS_SWATCH_CLASSES: Record<APPOINTMENT_STATUS, string> = {
  [APPOINTMENT_STATUS.BOOKED]:
    "bg-primary-100 border-primary-600 dark:bg-primary-900 dark:border-primary-300",
  [APPOINTMENT_STATUS.COMPLETED]:
    "bg-success-100 border-success-700 dark:bg-success-900 dark:border-success-300",
  [APPOINTMENT_STATUS.NO_SHOW]:
    "bg-warning-100 border-warning-600 dark:bg-warning-900 dark:border-warning-300",
  [APPOINTMENT_STATUS.CANCELLED]:
    "bg-neutral-100 border-neutral-400 opacity-70 dark:bg-neutral-700 dark:border-neutral-400",
};
