import React from "react";

import { cx } from "../../utils/classNames";

/** sm 34 (user button), md 40 (phone card), default 36 (table row), lg 44 (menu header), xl 48, 2xl 52 (doctor card). */
export type AvatarSize = "sm" | "default" | "md" | "lg" | "xl" | "2xl";

/**
 * The initials of a name: the first letter of its first two words, in
 * capitals, after a title ("Dr. Amira Ben Salah" is AB, "Mohamed Amine Ben
 * Abdelkader El Ouaer" is MA). An empty name gives an empty string.
 */
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter((word) => word && !/^dr\.?$/i.test(word))
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("en"))
    .join("");

type AvatarProps = Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> & {
  /** The person's name: the disc shows its initials. */
  name?: string;
  /** The initials themselves, when there is no name to take them from. */
  initials?: string;
  size?: AvatarSize;
};

/**
 * The initials of a person in a tinted disc (`dn-avatar`), one tint for
 * everyone. Decorative: the name beside it is the label.
 */
const Avatar = ({ name = "", initials: given, size = "default", className, ...rest }: AvatarProps) => (
  <span
    className={cx("dn-avatar", size !== "default" && `dn-avatar--${size}`, className)}
    aria-hidden="true"
    {...rest}
  >
    {given ?? initials(name)}
  </span>
);

/** An avatar beside a name and an optional second line (`dn-avatar-row`). */
export const AvatarRow = ({
  name,
  meta,
  size,
  as: Tag = "div",
  children,
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  name: string;
  /** The second line: a birth date, an email address. */
  meta?: React.ReactNode;
  size?: AvatarSize;
  /** `span` inside a table cell (the DataTable's name cell). */
  as?: "div" | "span";
  /** Replaces the name and meta lines (a name link and a badge in a table cell). */
  children?: React.ReactNode;
}) => (
  <Tag className={cx("dn-avatar-row", className)} {...rest}>
    <Avatar name={name} size={size} />
    <span className="dn-avatar-row__text">
      {children ?? (
        <>
          <span className="dn-avatar-row__name">{name}</span>
          {meta !== undefined && meta !== null && <span className="dn-avatar-row__meta">{meta}</span>}
        </>
      )}
    </span>
  </Tag>
);

export default Avatar;
