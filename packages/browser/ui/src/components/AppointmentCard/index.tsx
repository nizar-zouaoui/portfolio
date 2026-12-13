import React from "react";

import Button from "../Button";
import Card from "../Card";
import DateTile from "../DateTile";
import { cx } from "../../utils/classNames";

export type AppointmentDetail = {
  key: string;
  /** "Time", "Reason", "Price", "Your note". */
  term: React.ReactNode;
  value: React.ReactNode;
};

export type AppointmentCardProps = Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  /** The date tile's three lines ("Tue", "15", "Dec"). */
  date: { weekday: string; day: string | number; month: string };
  /** The dentist: "Dr. Amira Ben Salah", or "Your dentist" when unknown. */
  title?: React.ReactNode;
  /** "Clinique Dentaire du Lac, Tunis". */
  practice?: React.ReactNode;
  /** The status: an AppointmentStatusBadge (or a Badge). */
  status: React.ReactNode;
  /** Time, Reason, Price (see `appointmentPrice`), Your note: a `<dl>` in two columns. */
  details: readonly AppointmentDetail[];
  /** Past or cancelled: the muted tile. */
  past?: boolean;
  /** The foot line: the cancellation deadline, or where the record comes from. */
  note?: React.ReactNode;
  /** "Cancel appointment" (before the deadline only). */
  onCancel?: () => void;
  /** While the cancellation runs: "Cancelling...". */
  cancelling?: boolean;
  labels?: { cancel?: React.ReactNode; cancelling?: React.ReactNode };
  /** Under the foot line, inside the card: the Notice of a refused action. */
  children?: React.ReactNode;
};

/** The Price value: the amount in bold and its payment badge. */
export const appointmentPrice = (amount: React.ReactNode, badge?: React.ReactNode) => (
  <span className="dn-appt__price">
    <span className="dn-appt__amount">{amount}</span>
    {badge}
  </span>
);

/**
 * The patient's appointment card (`dn-card dn-card--round dn-appt`): the
 * date tile, the dentist and practice with the status, the details, and the
 * foot line with "Cancel appointment" while it may still be cancelled.
 */
const AppointmentCard = ({
  date,
  title = "Your dentist",
  practice,
  status,
  details,
  past = false,
  note,
  onCancel,
  cancelling = false,
  labels = {},
  className,
  children,
  ...rest
}: AppointmentCardProps) => {
  const hasNote = note !== undefined && note !== null;
  return (
    <Card as="article" round className={cx("dn-appt", past && "dn-appt--past", className)} {...rest}>
      <div className="dn-appt__main">
        <DateTile weekday={date.weekday} day={String(date.day)} month={date.month} />
        <div className="dn-appt__head">
          <div className="dn-appt__who">
            <h3 className="dn-appt__title">{title}</h3>
            {practice !== undefined && practice !== null && <p className="dn-appt__practice">{practice}</p>}
          </div>
          {status}
        </div>
        <dl className="dn-appt__details">
          {details.map((detail) => (
            <div className="dn-appt__item" key={detail.key}>
              <dt className="dn-appt__term">{detail.term}</dt>
              <dd className="dn-appt__def">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {(hasNote || onCancel) && (
        <div className="dn-appt__footer">
          {hasNote && <p className="dn-appt__note">{note}</p>}
          {onCancel && (
            <Button
              type="button"
              variant="destructive-outline"
              size="sm"
              className="dn-appt__cancel"
              loading={cancelling}
              loadingLabel={labels.cancelling ?? "Cancelling..."}
              onClick={onCancel}
            >
              {labels.cancel ?? "Cancel appointment"}
            </Button>
          )}
        </div>
      )}
      {children}
    </Card>
  );
};

export default AppointmentCard;
