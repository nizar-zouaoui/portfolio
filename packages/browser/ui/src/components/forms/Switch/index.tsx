"use client";

import React, { useId, useState } from "react";

import { errorId, FieldError } from "../Field/parts";
import Icon from "../../Icon";
import { cx } from "../../../utils/classNames";

/** What the old checkbox-based switch passed to `onChange`. */
export type SwitchChangeEvent = { target: { checked: boolean } };

export type SwitchProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onChange" | "value" | "defaultValue" | "role" | "type"
> & {
  /** The words beside the toggle; they name it (`aria-labelledby`). */
  label: React.ReactNode;
  /** A line under the words. */
  help?: React.ReactNode;
  /**
   * An error under the switch, announced. The design draws no invalid
   * switch: the message is the Field's error line, under the switch.
   */
  error?: React.ReactNode;
  checked?: boolean;
  /** The first state when `checked` is not given. */
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** @deprecated Use `onCheckedChange` (this one gets `{ target: { checked } }`). */
  onChange?: (event: SwitchChangeEvent) => void;
  /** sm: the small switch above lists ("Show archived"). */
  size?: "md" | "sm";
  /** Classes of the switch (`dn-switch`), the component's root. */
  className?: string;
  /** Classes of the toggle button: a static state such as `is-focus`. */
  controlClassName?: string;
};

/**
 * An on/off setting that applies at once (`dn-switch`): a real toggle,
 * `<button role="switch" aria-checked>`, named by the words beside it. The
 * knob carries a check when on. The ref and the other button props go to
 * the toggle.
 */
export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  (
    {
      label,
      help,
      error,
      checked,
      defaultChecked = false,
      onCheckedChange,
      onChange,
      size = "md",
      className,
      controlClassName,
      disabled,
      id,
      onClick,
      "aria-describedby": ariaDescribedBy,
      ...rest
    },
    ref,
  ) => {
    const generated = useId();
    const baseId = id ?? generated;
    const textId = `${baseId}-label`;
    const helpId = `${baseId}-help`;
    const [own, setOwn] = useState(defaultChecked);
    const on = checked ?? own;
    const toggle = (
      <div className={cx("dn-switch", size === "sm" && "dn-switch--sm", disabled && "is-disabled", className)}>
        <button
          ref={ref}
          id={id}
          type="button"
          className={cx("dn-switch__control", controlClassName)}
          role="switch"
          aria-checked={on}
          aria-invalid={error ? true : undefined}
          aria-labelledby={textId}
          aria-describedby={
            [ariaDescribedBy, help ? helpId : null, error ? errorId(baseId) : null].filter(Boolean).join(" ") ||
            undefined
          }
          disabled={disabled}
          onClick={(event) => {
            onClick?.(event);
            if (event.defaultPrevented) return;
            const next = !on;
            if (checked === undefined) setOwn(next);
            onCheckedChange?.(next);
            onChange?.({ target: { checked: next } });
          }}
          {...rest}
        >
          <span className="dn-switch__knob">
            <Icon name="check" />
          </span>
        </button>
        {help ? (
          // With a help line the name is the label alone and the help its description
          // (the preview names the switch by both: see the gallery exception).
          <span className="dn-switch__text">
            <span id={textId}>{label}</span>
            <span className="dn-switch__help" id={helpId}>
              {help}
            </span>
          </span>
        ) : (
          <span className="dn-switch__text" id={textId}>
            {label}
          </span>
        )}
      </div>
    );
    if (!error) return toggle;
    return (
      <>
        {toggle}
        <FieldError id={baseId}>{error}</FieldError>
      </>
    );
  },
);
Switch.displayName = "Switch";

/** @deprecated Use `Switch` (same props; `onCheckedChange` instead of `onChange`). */
export const SwitchField = Switch;

export default Switch;
