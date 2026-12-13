import React from "react";

import Avatar from "../Avatar";
import Button, { type IButton } from "../Button";
import Icon from "../Icon";
import { cx } from "../../utils/classNames";

/**
 * The row above the phone list (`dn-patient-list__bar`), 44px high: the
 * "Show archived" Switch on the left, the PatientSort button on the right.
 */
export const PatientListBar = ({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-patient-list__bar", className)} {...rest} />
);

/** The sort button of the phone list ("Name, A to Z"), teal and bold with a chevron, 44px target. */
export const PatientSort = ({ className, children, type = "button", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type={type} className={cx("dn-patient-sort", className)} {...rest}>
    {children}
    <Icon name="chevron-down" />
  </button>
);

/** The phone list (`<ul class="dn-patient-list">`), cards 12px apart. Label it ("Patients"). */
export const PatientList = ({ className, ...rest }: React.HTMLAttributes<HTMLUListElement>) => (
  <ul className={cx("dn-patient-list", className)} {...rest} />
);

export type PatientCardProps = Omit<React.LiHTMLAttributes<HTMLLIElement>, "children"> & {
  /** The patient's name: a link to the patient (`nameLink`) and the avatar's initials. */
  name: string;
  /** The address of the name link (a plain `<a>`); use `renderName` for a router link. */
  nameHref?: string;
  /** Renders the name link (a router link) with the given class and children. */
  renderName?: (props: { className: string; children: React.ReactNode }) => React.ReactNode;
  phone?: React.ReactNode;
  /** The email, or "No email" when left out. */
  email?: React.ReactNode;
  /** "Born 9 Jan 1991 · Age: 35 years". */
  born?: React.ReactNode;
  /** Archived: a muted avatar, the badge under the name (pass the Badge), two actions. */
  archived?: boolean;
  badge?: React.ReactNode;
  /** The PatientCardActions: Appointments, Edit, Archive (or Appointments, Restore). */
  actions?: React.ReactNode;
};

/**
 * The phone form of a patients row (`dn-patient-card`, an `<li>`): avatar,
 * name link, phone, email, birth date and age, and the actions along its foot.
 */
const PatientCard = ({
  name,
  nameHref,
  renderName,
  phone,
  email,
  born,
  archived = false,
  badge,
  actions,
  className,
  ...rest
}: PatientCardProps) => {
  const actionCount = React.Children.toArray(
    React.isValidElement<{ children?: React.ReactNode }>(actions) && actions.type === React.Fragment
      ? actions.props.children
      : actions,
  ).length;
  return (
    <li className={cx("dn-patient-card", archived && "dn-patient-card--archived", className)} {...rest}>
      <div className="dn-patient-card__body">
        <Avatar name={name} size="md" />
        <div className="dn-patient-card__text">
          {renderName ? (
            renderName({ className: "dn-patient-card__name", children: name })
          ) : (
            <a href={nameHref} className="dn-patient-card__name">
              {name}
            </a>
          )}
          {badge}
          {phone !== undefined && phone !== null && phone !== "" && (
            <p className="dn-patient-card__line">
              <Icon name="phone" />
              {phone}
            </p>
          )}
          <p className="dn-patient-card__line dn-patient-card__line--sub">
            <Icon name="mail" />
            <span>{email || "No email"}</span>
          </p>
          {born !== undefined && born !== null && <p className="dn-patient-card__born">{born}</p>}
        </div>
      </div>
      {actionCount > 0 && (
        <div className={cx("dn-patient-card__actions", actionCount === 2 && "dn-patient-card__actions--two")}>
          {actions}
        </div>
      )}
    </li>
  );
};

/** One action along the card's foot: a quiet (or destructive quiet) lg Button, squared and divided by lines. */
export const PatientCardAction = ({ className, variant = "quiet", size = "lg", type = "button", ...rest }: IButton) => (
  <Button type={type} variant={variant} size={size} className={cx("dn-patient-card__action", className)} {...rest} />
);

export default PatientCard;
