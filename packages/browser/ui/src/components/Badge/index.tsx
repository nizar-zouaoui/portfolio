import React from "react";

import Icon, { type IconName } from "../Icon";
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_TONES,
  AppointmentStatusValue,
  type BadgeDesignTone,
  type BadgeTone,
  cancelledByText,
  CancelledByValue,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
  PaymentStatusValue,
  PRACTICE_STATUS_LABELS,
  PRACTICE_STATUS_TONES,
  PracticeStatusValue,
} from "../../status";
import { cx } from "../../utils/classNames";

/** The old colour names on the design's tones. */
const TONE: Record<BadgeTone, BadgeDesignTone> = {
  info: "info",
  success: "success",
  warning: "warning",
  error: "error",
  neutral: "neutral",
  cancelled: "cancelled",
  blue: "info",
  green: "success",
  grey: "neutral",
  amber: "warning",
  red: "error",
};

export interface IBadge extends React.HTMLAttributes<HTMLSpanElement> {
  /** info, success, warning, error, neutral or cancelled (the old colour names still work). */
  tone: BadgeTone;
  children: React.ReactNode;
  /** An icon in place of the dot (the archive icon of "Archived"). */
  icon?: IconName;
  /** A caption under the pill ("by the patient"). */
  detail?: React.ReactNode;
}

/**
 * A status pill (`dn-badge`): the word, with a dot of the tone's colour
 * (a hollow ring for Cancelled). The word is always written: never colour
 * alone. With `detail`, the pill and its caption sit in a `dn-badge-group`.
 */
const Badge: React.FC<IBadge> = ({ tone, children, icon, detail, className, ...rest }) => {
  const pill = (
    <span className={cx("dn-badge", `dn-badge--${TONE[tone]}`, !detail && className)} {...(detail ? {} : rest)}>
      {icon ? <Icon name={icon} /> : <span className="dn-badge__dot" aria-hidden="true"></span>}
      {children}
    </span>
  );
  if (!detail) return pill;
  return (
    <span className={cx("dn-badge-group", className)} {...rest}>
      {pill}
      <span className="dn-badge__caption">{detail}</span>
    </span>
  );
};

export default Badge;

/** An appointment's status, with who cancelled it under "Cancelled". */
export const AppointmentStatusBadge: React.FC<{
  status: AppointmentStatusValue | string;
  cancelledBy?: CancelledByValue | null;
  viewer?: "practice" | "patient";
  className?: string;
}> = ({ status, cancelledBy, viewer = "practice", className }) => {
  const known = status as AppointmentStatusValue;
  return (
    <Badge
      tone={APPOINTMENT_STATUS_TONES[known] ?? "neutral"}
      detail={status === "CANCELLED" ? cancelledByText(cancelledBy, viewer) : undefined}
      className={className}
    >
      {APPOINTMENT_STATUS_LABELS[known] ?? status}
    </Badge>
  );
};

/** A payment's status; `label` overrides the word (the patient side says "To pay at the practice"). */
export const PaymentStatusBadge: React.FC<{
  status: PaymentStatusValue | string;
  label?: string;
  className?: string;
}> = ({ status, label, className }) => {
  const known = status as PaymentStatusValue;
  return (
    <Badge tone={PAYMENT_STATUS_TONES[known] ?? "neutral"} className={className}>
      {label ?? PAYMENT_STATUS_LABELS[known] ?? status}
    </Badge>
  );
};

/** A practice's status: Active or Suspended. */
export const PracticeStatusBadge: React.FC<{
  status: PracticeStatusValue | string;
  className?: string;
}> = ({ status, className }) => {
  const known = status as PracticeStatusValue;
  return (
    <Badge tone={PRACTICE_STATUS_TONES[known] ?? "neutral"} className={className}>
      {PRACTICE_STATUS_LABELS[known] ?? status}
    </Badge>
  );
};
