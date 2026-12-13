import React, { useId } from "react";

import Avatar, { initials } from "../Avatar";
import Card from "../Card";
import Icon from "../Icon";
import { AppLink } from "../links";
import { cx } from "../../utils/classNames";

export type DoctorCardProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** With the title the dentist set: "Dr. Amira Ben Salah". */
  name: string;
  /** The dentist's page. */
  href: string;
  /** "General dentistry, Orthodontics" (or a list, joined with commas). */
  specialities?: React.ReactNode | readonly string[];
  /** "{practice}, {city}". */
  place?: React.ReactNode;
  /** The avatar's letters when they are not the name's first two (see Avatar). */
  initials?: string;
  /** The avatar at 48 (a phone) instead of 52. */
  phone?: boolean;
  /** The heading level of the name (an `h2` in the results). */
  headingLevel?: 2 | 3;
  /** A static state for previews on the name link (`is-focus`). */
  linkClassName?: string;
};

const joinList = (value: React.ReactNode | readonly string[]) =>
  Array.isArray(value) ? value.join(", ") : (value as React.ReactNode);

/**
 * A result of "Find a dentist" (`dn-card dn-card--hover dn-doctor`): the
 * avatar, the name (the only link, stretched over the whole card), the
 * specialities, the place, a chevron. An article named by its heading.
 */
const DoctorCard = ({
  name,
  href,
  specialities,
  place,
  initials: letters,
  phone = false,
  headingLevel = 2,
  linkClassName,
  className,
  ...rest
}: DoctorCardProps) => {
  const nameId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <Card as="article" padding="default" hover className={cx("dn-doctor", className)} aria-labelledby={nameId} {...rest}>
      <Avatar name={name} initials={letters} size={phone ? "xl" : "2xl"} />
      <div className="dn-doctor__main">
        <Heading className="dn-doctor__name" id={nameId}>
          <AppLink className={cx("dn-doctor__link", linkClassName)} href={href}>
            {name}
          </AppLink>
        </Heading>
        {specialities !== undefined && specialities !== null && (
          <p className="dn-doctor__specialities">{joinList(specialities)}</p>
        )}
        {place !== undefined && place !== null && (
          <p className="dn-doctor__place">
            <Icon name="map-pin" />
            <span>{place}</span>
          </p>
        )}
      </div>
      <span className="dn-doctor__go" aria-hidden="true">
        <Icon name="chevron-right" />
      </span>
    </Card>
  );
};

/** The list of results (`dn-doctor-list`), one DoctorCard per item. */
export const DoctorList = ({ className, children, ...rest }: React.HTMLAttributes<HTMLUListElement>) => (
  <ul className={cx("dn-doctor-list", className)} {...rest}>
    {React.Children.map(children, (child) => (child === null || child === undefined ? null : <li>{child}</li>))}
  </ul>
);

export type DoctorProfileHeaderProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  name: string;
  specialities?: React.ReactNode | readonly string[];
  /** The facts: the practice and town, the phone. */
  place?: React.ReactNode;
  phoneNumber?: React.ReactNode;
  /** The disc's letters when they are not the name's first two. */
  initials?: string;
  /** "Back to the doctor search": its link; none without one. */
  backHref?: string;
  backLabel?: React.ReactNode;
  /** The phone sizes at any width (automatic under 600px). */
  phone?: boolean;
};

/**
 * The top of a dentist's page (`dn-doctor dn-doctor--profile`): the back
 * link, the initials disc, the page's `h1`, the specialities and the facts.
 */
export const DoctorProfileHeader = ({
  name,
  specialities,
  place,
  phoneNumber,
  initials: letters,
  backHref,
  backLabel = "Back to the doctor search",
  phone = false,
  className,
  ...rest
}: DoctorProfileHeaderProps) => {
  const titleId = useId();
  const hasFacts = (place !== undefined && place !== null) || (phoneNumber !== undefined && phoneNumber !== null);
  return (
    <header className={cx("dn-doctor dn-doctor--profile", phone && "dn-doctor--phone", className)} {...rest}>
      {backHref !== undefined && (
        <AppLink className="dn-doctor__back" href={backHref}>
          <Icon name="chevron-left" />
          {backLabel}
        </AppLink>
      )}
      <span className="dn-doctor__initials" aria-hidden="true">
        {letters ?? initials(name)}
      </span>
      <div className="dn-doctor__main">
        <h1 className="dn-doctor__title" id={titleId}>
          {name}
        </h1>
        {specialities !== undefined && specialities !== null && (
          <p className="dn-doctor__specialities">{joinList(specialities)}</p>
        )}
        {hasFacts && (
          <ul className="dn-doctor__facts">
            {place !== undefined && place !== null && (
              <li className="dn-doctor__place">
                <Icon name="map-pin" />
                <span>{place}</span>
              </li>
            )}
            {phoneNumber !== undefined && phoneNumber !== null && (
              <li className="dn-doctor__place">
                <Icon name="phone" />
                <span>{phoneNumber}</span>
              </li>
            )}
          </ul>
        )}
      </div>
    </header>
  );
};

export default DoctorCard;
