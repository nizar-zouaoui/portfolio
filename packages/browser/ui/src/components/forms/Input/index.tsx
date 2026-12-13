"use client";

import React, { HTMLInputTypeAttribute } from "react";
import {
  Control,
  Controller,
  FieldError,
  FieldValues,
  get,
  Path,
  RegisterOptions,
  useFormContext,
} from "react-hook-form";

import { type FieldIcon, TextField } from "./TextField";
import { describedBy, Field } from "../Field/parts";

interface IInput<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label?: string;
  /** @deprecated Not used. */
  displayName?: string;
  placeholder?: string;
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  type?: HTMLInputTypeAttribute;
  defaultValue?: TFieldValues[Path<TFieldValues>];
  autoComplete?: string;
  /** Phones: "none" keeps the keyboard from capitalising the first letter. */
  autoCapitalize?: string;
  /** Safari: "off" keeps the keyboard from "correcting" what is typed. */
  autoCorrect?: string;
  spellCheck?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  /** A left icon that repeats the field's meaning: a name of the set (mail, phone, lock). */
  icon?: FieldIcon;
  /** @deprecated Use `icon`. */
  leftIcon?: FieldIcon;
  /** A decorative right icon. */
  rightIcon?: FieldIcon;
  /** Called with the field's text after each change (an input's value is always a string). */
  onChange?: (value: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  /** md (40, default) or lg (48, phones). `sm` is an old name for md. */
  size?: "sm" | "md" | "lg";
  /** @deprecated Every field has one look. */
  variant?: "default" | "filled" | "outlined";
  /** The help under the field. */
  help?: React.ReactNode;
  /** @deprecated Use `help`. */
  helpText?: string;
  /** "(optional)" after the label (when the form marks optional fields). */
  optional?: boolean;
  /** For type="number": the step and limits of the browser's own field. */
  step?: number;
  min?: number;
  max?: number;
  maxLength?: number;
  /** The control's id; default `<name>-input`. */
  id?: string;
  /** A password field: starts with its characters shown. */
  defaultShown?: boolean;
  /**
   * An error the form state cannot hold (a sentence with a link, from the
   * server's answer); shown when the form state has no error for the field.
   */
  error?: React.ReactNode;
  /** Marks the field invalid without a sentence under it (a form-level line explains it). */
  invalid?: boolean;
  /** Classes of the field (`dn-field`). */
  className?: string;
  /** Classes of the input's box (`dn-input`): a static state such as `is-focus`. */
  boxClassName?: string;
}

/**
 * A text field of a react-hook-form form: label (with the star when a rule
 * requires it), the input in its box, then help or error. The error comes
 * from the form's state.
 */
const Input = <TFieldValues extends FieldValues>({
  label,
  name,
  placeholder,
  control,
  rules,
  type = "text",
  defaultValue,
  autoComplete,
  autoCapitalize,
  autoCorrect,
  spellCheck,
  inputMode,
  icon,
  leftIcon,
  rightIcon,
  onChange,
  disabled,
  readOnly,
  size = "md",
  help,
  helpText,
  optional,
  step,
  min,
  max,
  maxLength,
  id,
  defaultShown,
  error: callerError,
  invalid = false,
  className,
  boxClassName,
}: IInput<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();

  const inputId = id ?? `${name}-input`;
  const required = Boolean(rules?.required);
  const error: FieldError | undefined = get(errors, name);
  const stateMessage = error ? (typeof error.message === "string" && error.message) || " " : undefined;
  const message: React.ReactNode = stateMessage ?? (callerError || undefined);
  const helpContent = help ?? helpText;

  return (
    <Field
      id={inputId}
      label={label}
      required={required}
      optional={optional}
      help={helpContent}
      error={message}
      className={className}
    >
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={rules}
        render={({ field }) => (
          <TextField
            id={inputId}
            type={type}
            size={size === "lg" ? "lg" : "md"}
            icon={icon ?? leftIcon}
            rightIcon={rightIcon}
            defaultShown={defaultShown}
            className={boxClassName}
            autoComplete={autoComplete}
            autoCapitalize={autoCapitalize}
            autoCorrect={autoCorrect}
            spellCheck={spellCheck}
            inputMode={inputMode}
            step={step}
            min={min}
            max={max}
            maxLength={maxLength}
            placeholder={placeholder}
            disabled={disabled}
            readOnly={readOnly}
            ref={field.ref}
            onBlur={field.onBlur}
            // always controlled: no uncontrolled-to-controlled warning
            value={field.value ?? ""}
            onChange={(event) => {
              field.onChange(event);
              onChange?.(event.target.value);
            }}
            invalid={Boolean(error) || Boolean(message) || invalid}
            aria-describedby={describedBy(inputId, { help: helpContent, error: message })}
            aria-required={required || undefined}
          />
        )}
      />
    </Field>
  );
};

export default Input;
