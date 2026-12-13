"use client";

import React, { useState } from "react";

import Icon, { type IconName } from "../../Icon";
import { cx } from "../../../utils/classNames";

/** An icon beside the words: a name of the set, or an icon element (old callers). */
export type FieldIcon = IconName | React.ReactElement<{ className?: string }>;

/** An icon in an input's box, with the box's icon class (decorative). */
export const boxIcon = (icon: FieldIcon | undefined, className: string) => {
  if (!icon) return null;
  if (typeof icon === "string") return <Icon name={icon} className={className} />;
  return React.isValidElement(icon)
    ? React.cloneElement(icon, { className: cx(icon.props.className, className) })
    : null;
};

export type TextFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & {
  /** Flags the control `aria-invalid` (red edge and halo). */
  invalid?: boolean;
  /** md 40 (default), lg 48 (phones). */
  size?: "md" | "lg";
  /** An icon on the left that repeats the field's meaning (mail, phone, lock). */
  icon?: FieldIcon;
  /** A decorative icon on the right (map-pin). */
  rightIcon?: FieldIcon;
  /** A password field: starts with its characters shown. */
  defaultShown?: boolean;
  /** Classes of the box (`dn-input`), the component's root. */
  className?: string;
};

/**
 * A text field (`dn-input`): the box with an optional icon and the
 * `<input>`. A password field gets the show / hide button. Put it in a
 * Field for its label, help and error. The ref and every input prop go to
 * the `<input>`.
 */
export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  ({ invalid, size = "md", icon, rightIcon, defaultShown = false, className, type = "text", ...rest }, ref) => {
    const [shown, setShown] = useState(defaultShown);
    const isPassword = type === "password";
    const toggle = shown ? "Hide password" : "Show password";
    return (
      <div className={cx("dn-input", size === "lg" && "dn-input--lg", className)}>
        {boxIcon(icon, "dn-input__icon")}
        <input
          ref={ref}
          className="dn-input__control"
          type={isPassword && shown ? "text" : type}
          aria-invalid={invalid || undefined}
          {...rest}
        />
        {boxIcon(rightIcon, "dn-input__icon")}
        {isPassword && (
          <button
            type="button"
            className="dn-input__toggle"
            aria-label={toggle}
            title={toggle}
            onClick={() => setShown((value) => !value)}
            disabled={rest.disabled}
          >
            <Icon name={shown ? "eye-off" : "eye"} />
          </button>
        )}
      </div>
    );
  },
);
TextField.displayName = "TextField";

