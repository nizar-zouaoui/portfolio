import React from "react";

import { type IconName, ICONS } from "./icons";

export type { IconName } from "./icons";

/** The icon sizes of the stylesheet: xs 14, sm 16, md 18 (default), lg 20, xl 22, 2xl 24, 3xl 28. */
export type IconSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";

export type IconProps = Omit<React.SVGProps<SVGSVGElement>, "name" | "children" | "ref"> & {
  /** One of the 44 icons of the set. */
  name: IconName;
  /** md (18px) has no modifier class; the others add `dn-icon--<size>`. */
  size?: IconSize;
  /** The heavier 2px stroke by class (`dn-icon--bold`: sort arrow, chip check). */
  bold?: boolean;
  /** Turns (`dn-icon--spin`): the spinner. */
  spin?: boolean;
  /** Replaces the drawn stroke width attribute (the 2px x of a tag's remove button). */
  strokeWidth?: string;
};

/** The names of the 44 icons, in the set's order. */
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

/** The class list of an icon. */
export const iconClasses = ({
  size,
  bold,
  spin,
  className,
}: Pick<IconProps, "size" | "bold" | "spin" | "className">) =>
  [
    "dn-icon",
    size && size !== "md" ? `dn-icon--${size}` : null,
    bold ? "dn-icon--bold" : null,
    spin ? "dn-icon--spin" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");

/**
 * An icon of the design system's set: inline SVG in `currentColor`, hidden
 * from screen readers (an icon repeats a word; an icon-only control carries
 * its own `aria-label`).
 *
 *   <Icon name="calendar-check" size="sm" />
 */
const Icon = ({ name, size, bold, spin, strokeWidth, className, ...rest }: IconProps) => {
  const drawing: { strokeWidth?: string; shapes: readonly (readonly [string, Readonly<Record<string, string>>])[] } =
    ICONS[name];
  return (
    <svg
      className={iconClasses({ size, bold, spin, className })}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth ?? drawing.strokeWidth ?? "1.5"}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {drawing.shapes.map(([tag, attributes], index) =>
        React.createElement(tag, { key: index, ...attributes }),
      )}
    </svg>
  );
};

export default Icon;
