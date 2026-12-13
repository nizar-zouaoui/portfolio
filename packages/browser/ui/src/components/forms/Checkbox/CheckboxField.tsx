import React, { useId } from "react";

import Icon from "../../Icon";
import { cx } from "../../../utils/classNames";

export type CheckboxFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: React.ReactNode;
  /** A line under the label, in the label (13px subtle). */
  help?: React.ReactNode;
  /** The error under the label, announced (`role="alert"`); flags the box invalid. */
  error?: React.ReactNode;
  /** Classes of the label (`dn-checkbox`), the component's root. */
  className?: string;
};

/**
 * A checkbox with its label on the right (`dn-checkbox`): the whole label is
 * the click target; help and error sit under the words. The ref and every
 * input prop go to the `<input type="checkbox">`.
 */
export const CheckboxField = React.forwardRef<HTMLInputElement, CheckboxFieldProps>(
  ({ label, help, error, className, id, disabled, ...rest }, ref) => {
    const generated = useId();
    const errorElementId = `${id ?? generated}-error`;
    return (
      <label className={cx("dn-checkbox", disabled && "is-disabled", className)}>
        <span className="dn-checkbox__control">
          <input
            ref={ref}
            id={id}
            className="dn-checkbox__input"
            type="checkbox"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorElementId : undefined}
            {...rest}
          />
          <Icon name="check" className="dn-checkbox__mark" />
        </span>
        <span className="dn-checkbox__text">
          {label}
          {help && <span className="dn-checkbox__help">{help}</span>}
          {error && (
            <span className="dn-checkbox__error" id={errorElementId} role="alert">
              <Icon name="alert" />
              <span>{error}</span>
            </span>
          )}
        </span>
      </label>
    );
  },
);
CheckboxField.displayName = "CheckboxField";
