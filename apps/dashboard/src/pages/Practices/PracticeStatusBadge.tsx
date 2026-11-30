import { PRACTICE_STATUS } from "@nizar-repo/practices-types";

const PRACTICE_STATUS_LABELS: Record<PRACTICE_STATUS, string> = {
  [PRACTICE_STATUS.ACTIVE]: "Active",
  [PRACTICE_STATUS.SUSPENDED]: "Suspended",
};

const STATUS_STYLES: Record<PRACTICE_STATUS, string> = {
  [PRACTICE_STATUS.ACTIVE]:
    "bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200",
  [PRACTICE_STATUS.SUSPENDED]:
    "bg-error-100 text-error-800 dark:bg-error-900 dark:text-error-200",
};

/** A coloured badge with the practice's status. */
export const PracticeStatusBadge = ({ status }: { status: PRACTICE_STATUS }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[status] ?? ""}`}
  >
    {PRACTICE_STATUS_LABELS[status] ?? status}
  </span>
);
