import React from "react";

import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_TONES,
  AppointmentStatusValue,
  BadgeTone,
  cancelledByText,
  CancelledByValue,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
  PaymentStatusValue,
  PRACTICE_STATUS_LABELS,
  PRACTICE_STATUS_TONES,
  PracticeStatusValue,
} from "../../status";

export interface IBadge {
  tone: BadgeTone;
  children: React.ReactNode;
  /** A second, smaller line under the badge ("by the patient"). */
  detail?: React.ReactNode;
  className?: string;
}

/**
 * A status pill with a fixed colour per meaning (blue booked, green done or
 * paid or approved or active, grey cancelled or free, amber waiting or
 * no-show, red rejected or suspended), in light and dark mode. The word is
 * always written: never colour alone.
 */
const Badge: React.FC<IBadge> = ({
  tone,
  children,
  detail,
  className = "",
}) => {
  const pill = (
    <span className={`badge badge-${tone} ${className}`.trim()}>
      {children}
    </span>
  );
  if (!detail) return pill;
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      {pill}
      <span className="text-xs text-neutral-600 dark:text-neutral-300">
        {detail}
      </span>
    </span>
  );
};

export default Badge;

/** An appointment's status, with who cancelled it under "Cancelled". */
export const AppointmentStatusBadge: React.FC<{
  status: AppointmentStatusValue | string;
  cancelledBy?: CancelledByValue | null;
  viewer?: "practice" | "patient";
}> = ({ status, cancelledBy, viewer = "practice" }) => {
  const known = status as AppointmentStatusValue;
  return (
    <Badge
      tone={APPOINTMENT_STATUS_TONES[known] ?? "grey"}
      detail={
        status === "CANCELLED"
          ? cancelledByText(cancelledBy, viewer)
          : undefined
      }
    >
      {APPOINTMENT_STATUS_LABELS[known] ?? status}
    </Badge>
  );
};

/** A payment's status; `label` overrides the word (the patient side says "To pay at the practice"). */
export const PaymentStatusBadge: React.FC<{
  status: PaymentStatusValue | string;
  label?: string;
}> = ({ status, label }) => {
  const known = status as PaymentStatusValue;
  return (
    <Badge tone={PAYMENT_STATUS_TONES[known] ?? "grey"}>
      {label ?? PAYMENT_STATUS_LABELS[known] ?? status}
    </Badge>
  );
};

export const PracticeStatusBadge: React.FC<{
  status: PracticeStatusValue | string;
}> = ({ status }) => {
  const known = status as PracticeStatusValue;
  return (
    <Badge tone={PRACTICE_STATUS_TONES[known] ?? "grey"}>
      {PRACTICE_STATUS_LABELS[known] ?? status}
    </Badge>
  );
};
