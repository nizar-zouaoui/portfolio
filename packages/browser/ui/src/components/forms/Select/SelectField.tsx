import React from "react";

import Icon from "../../Icon";
import { cx } from "../../../utils/classNames";

export type SelectFieldProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  /** Flags the control `aria-invalid`. */
  invalid?: boolean;
  /** md 40 (default), lg 48 (phones). */
  size?: "md" | "lg";
  /** Classes of the box (`dn-select`), the component's root. */
  className?: string;
};

/**
 * A select (`dn-select`): the browser's own `<select>` in the input's box,
 * with the system's chevron. Pass the `<option>`s as children. The ref and
 * every select prop go to the `<select>`.
 */
export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ invalid, size = "md", className, children, ...rest }, ref) => (
    <div className={cx("dn-select", size === "lg" && "dn-select--lg", className)}>
      <select ref={ref} className="dn-select__control" aria-invalid={invalid || undefined} {...rest}>
        {children}
      </select>
      <Icon name="chevron-down" className="dn-select__chevron" />
    </div>
  ),
);
SelectField.displayName = "SelectField";

/**
 * One option. The value attribute is written only when it differs from the
 * words (an option without one has its words as its value).
 */
export const SelectOption = ({
  value,
  label,
  disabled,
}: {
  value: string;
  label: string;
  disabled?: boolean;
}) => (
  <option value={value === label ? undefined : value} disabled={disabled}>
    {label}
  </option>
);
