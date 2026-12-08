import React, { HTMLInputTypeAttribute, useState } from "react";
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

import {
  controlClasses,
  describedBy,
  FieldError as FieldErrorText,
  FieldHelp,
  FieldLabel,
} from "../Field";

interface IInput<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label?: string;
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
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Called with the field's text after each change (an input's value is always a string). */
  onChange?: (value: string) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "filled" | "outlined";
  helpText?: string;
  /** For type="number": the step and limits of the browser's own field. */
  step?: number;
  min?: number;
  max?: number;
}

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
  leftIcon,
  rightIcon,
  onChange,
  disabled = false,
  size = "md",
  variant = "default",
  helpText,
  step,
  min,
  max,
}: IInput<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();

  const [viewPassword, setViewPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const toggleViewPassword = () => setViewPassword(!viewPassword);

  const inputType = type === "password" && viewPassword ? "text" : type;
  const inputId = `${name}-input`;
  const required = rules?.required;
  const error: FieldError | undefined = get(errors, name);
  const hasError = !!error;
  // `size` and `variant` are kept for callers; every field has one height and look.
  void size;
  void variant;

  const iconColour = hasError
    ? "text-error-500 dark:text-error-400"
    : isFocused
      ? "text-primary-500 dark:text-primary-300"
      : "text-neutral-400 dark:text-neutral-400";

  const inputStyles = controlClasses(
    hasError,
    `${leftIcon ? "pl-10" : ""} ${rightIcon || type === "password" ? "pr-10" : ""}`
  );

  // Eye icons for password visibility
  const EyeIcon = () => (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
    </svg>
  );

  const EyeSlashIcon = () => (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.05 13.707M9.878 9.878l-3.29-3.29m7.532 7.532L9.878 9.878m4.242 4.242L9.878 9.878m4.242 4.242l3.29 3.29m-3.29-3.29l3.29-3.29"
      />
    </svg>
  );

  return (
    <div className="field">
      {label && (
        <FieldLabel htmlFor={inputId} required={!!required}>
          {label}
        </FieldLabel>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className={`pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 transition-colors duration-200 ${iconColour}`}
          >
            {leftIcon}
          </span>
        )}

        <Controller
          name={name}
          control={control}
          defaultValue={defaultValue}
          rules={rules}
          render={({ field }) => (
            <input
              id={inputId}
              autoComplete={autoComplete}
              autoCapitalize={autoCapitalize}
              autoCorrect={autoCorrect}
              spellCheck={spellCheck}
              className={inputStyles}
              type={inputType}
              step={step}
              min={min}
              max={max}
              placeholder={placeholder || ""}
              {...field}
              // always controlled: no uncontrolled-to-controlled warning
              value={field.value ?? ""}
              onChange={(e) => {
                field.onChange(e);
                onChange?.(e.target.value);
              }}
              onFocus={() => {
                setIsFocused(true);
              }}
              onBlur={() => {
                setIsFocused(false);
                field.onBlur();
              }}
              disabled={disabled}
              aria-describedby={describedBy(inputId, {
                help: helpText,
                error: hasError,
              })}
              aria-invalid={hasError}
              aria-required={required ? true : undefined}
            />
          )}
        />

        {type === "password" ? (
          <button
            type="button"
            onClick={toggleViewPassword}
            className={`absolute inset-y-0 right-0 flex items-center rounded-r-lg pr-3 transition-colors duration-200 hover:text-neutral-700 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:text-neutral-200 ${iconColour}`}
            aria-label={viewPassword ? "Hide password" : "Show password"}
            aria-pressed={viewPassword}
          >
            {viewPassword ? <EyeSlashIcon /> : <EyeIcon />}
          </button>
        ) : rightIcon ? (
          <span
            className={`pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 transition-colors duration-200 ${iconColour}`}
          >
            {rightIcon}
          </span>
        ) : null}
      </div>

      {helpText && !hasError && <FieldHelp id={inputId}>{helpText}</FieldHelp>}
      {hasError && (
        <FieldErrorText id={inputId}>{error?.message as string}</FieldErrorText>
      )}
    </div>
  );
};

export default Input;
