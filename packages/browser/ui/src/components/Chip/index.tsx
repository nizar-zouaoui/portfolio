import React, { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

import Icon from "../Icon";
import { cx } from "../../utils/classNames";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  /** Picked (a chosen time): `aria-pressed="true"`, the tint, the teal edge and a check. */
  selected?: boolean;
  /** "time" (default, a free time) or "suggestion" (a dashed pill with a plus: a speciality to add). */
  variant?: "time" | "suggestion";
  /** lg: 48px, for phone booking. */
  size?: "md" | "lg";
};

/**
 * A small choice (`dn-chip`): a free time, or a suggestion to add. It is a
 * toggle button and always reports its state through `aria-pressed`. A taken
 * time is `disabled` (struck through by the stylesheet).
 */
const Chip = React.forwardRef<HTMLButtonElement, Props>(
  ({ children, selected = false, variant = "time", size = "md", className, type = "button", ...rest }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cx(
        "dn-chip",
        variant === "suggestion" && "dn-chip--suggestion",
        size === "lg" && "dn-chip--lg",
        className,
      )}
      {...rest}
    >
      {selected ? (
        <Icon name="check" bold />
      ) : variant === "suggestion" ? (
        <Icon name="plus" />
      ) : null}
      <span>{children}</span>
    </button>
  ),
);
Chip.displayName = "Chip";

/**
 * A labelled group of chips (`role="group"`, "Free times on Tuesday 15
 * December"): a wrapping row, or the booking card's three-column grid.
 */
export const ChipGroup = ({
  label,
  layout = "row",
  className,
  children,
  ...rest
}: Omit<HTMLAttributes<HTMLDivElement>, "aria-label"> & {
  label: string;
  layout?: "row" | "grid";
}) => (
  <div
    role="group"
    aria-label={label}
    className={cx(layout === "grid" ? "dn-chip-grid" : "dn-chip-group", className)}
    {...rest}
  >
    {children}
  </div>
);

export default Chip;
