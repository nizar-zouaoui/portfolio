import React from "react";

import Avatar from "../Avatar";
import Button, { type IButton } from "../Button";
import Icon, { type IconName } from "../Icon";
import { LoaderInline } from "../Loader";
import { cx } from "../../utils/classNames";

export type PickListProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** The list's name ("Patients found", "Possible matches", "Who are you?"). */
  label?: string;
  /** Big rows with an icon tile (`dn-picklist--roomy`): a choice of kind. */
  roomy?: boolean;
  /** While the rows load: the "...ing" line ("Looking for possible matches..."). */
  loading?: React.ReactNode;
  /** Nothing found: one sentence, announced ("No patient found."). Shown when there are no children. */
  empty?: React.ReactNode;
  /** PickListButton or PickListRow elements. */
  children?: React.ReactNode;
};

/**
 * A short list of rows to pick one from (`dn-picklist`): a `<ul>` labelled by
 * what it holds. While loading it shows the Loader line, and with no rows the
 * `empty` sentence (`role="status"`). A failure to load is a Notice above it.
 */
const PickList = ({ label, roomy = false, loading, empty, children, className, ...rest }: PickListProps) => {
  const classes = cx("dn-picklist", roomy && "dn-picklist--roomy", className);
  const hasRows = React.Children.toArray(children).length > 0;
  if (loading !== undefined && loading !== null && loading !== false)
    return (
      <div className={classes} {...rest}>
        <div className="dn-picklist__state">
          <LoaderInline>{loading}</LoaderInline>
        </div>
      </div>
    );
  if (!hasRows && empty !== undefined && empty !== null && empty !== false)
    return (
      <div className={classes} {...rest}>
        <p className="dn-picklist__state" role="status">
          {empty}
        </p>
      </div>
    );
  return (
    <ul className={classes} aria-label={label} {...rest}>
      {children}
    </ul>
  );
};

type RowLead = {
  /** The person's name: the avatar shows its initials (left out with `icon`). */
  name: React.ReactNode;
  /** The initials' source when `name` is not plain text. */
  avatarName?: string;
  /** An icon tile in place of the avatar (roomy rows). */
  icon?: IconName;
  /** "Born 17 Apr 1990 · +216 52 123 456". */
  meta?: React.ReactNode;
};

const lead = ({ name, avatarName, icon }: RowLead) =>
  icon ? (
    <span className="dn-picklist__tile" aria-hidden="true">
      <Icon name={icon} />
    </span>
  ) : (
    <Avatar name={avatarName ?? (typeof name === "string" ? name : "")} />
  );

export type PickListButtonProps = RowLead &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "name"> & {
    /** The row is the current choice (`aria-pressed`). */
    selected?: boolean;
  };

/**
 * A whole-row button (one press picks and moves on): avatar or tile, name,
 * meta and a chevron. Name it "Choose {name}" with `aria-label` where the
 * product does.
 */
export const PickListButton = ({
  name,
  avatarName,
  icon,
  meta,
  selected,
  disabled,
  className,
  ...rest
}: PickListButtonProps) => (
  <li className="dn-picklist__item">
    <button
      type="button"
      className={cx("dn-picklist__row", "dn-picklist__row--button", disabled && "is-disabled", className)}
      aria-pressed={selected === undefined ? undefined : selected}
      disabled={disabled}
      {...rest}
    >
      {lead({ name, avatarName, icon })}
      <span className="dn-picklist__text">
        <span className="dn-picklist__name">{name}</span>
        {meta !== undefined && meta !== null && <span className="dn-picklist__meta">{meta}</span>}
      </span>
      <span className="dn-picklist__go" aria-hidden="true">
        <Icon name="chevron-right" />
      </span>
    </button>
  </li>
);

export type PickListRowProps = RowLead &
  Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
    /** What equals the booking: "Matches: Name, Birth date, Phone". */
    match?: React.ReactNode;
    /** Why the row cannot be picked (with a disabled action). */
    note?: React.ReactNode;
    /** The row's own verb: a PickListAction ("Link to this patient"). */
    action?: React.ReactNode;
  };

/** A row that shows details and holds its own action; the row itself is not focusable. */
export const PickListRow = ({ name, avatarName, icon, meta, match, note, action, className, ...rest }: PickListRowProps) => (
  <li className="dn-picklist__item">
    <div className={cx("dn-picklist__row", className)} {...rest}>
      {lead({ name, avatarName, icon })}
      <div className="dn-picklist__text">
        <p className="dn-picklist__name">{name}</p>
        {meta !== undefined && meta !== null && <p className="dn-picklist__meta">{meta}</p>}
        {match !== undefined && match !== null && (
          <p className="dn-picklist__match">
            <Icon name="check" />
            <span>{match}</span>
          </p>
        )}
        {note !== undefined && note !== null && <p className="dn-picklist__note">{note}</p>}
      </div>
      {action}
    </div>
  </li>
);

/** The action of a PickListRow: a primary sm Button (`dn-picklist__action`). */
export const PickListAction = ({ className, variant = "primary", size = "sm", type = "button", ...rest }: IButton) => (
  <Button type={type} variant={variant} size={size} className={cx("dn-picklist__action", className)} {...rest} />
);

export default PickList;
