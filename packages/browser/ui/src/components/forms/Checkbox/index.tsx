"use client";

import React from "react";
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

import { CheckboxField } from "./CheckboxField";

interface ICheckbox<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label: React.ReactNode;
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  help?: React.ReactNode;
  /** @deprecated Use `help`. */
  helpText?: string;
  disabled?: boolean;
  /** The input's id; default `<name>-checkbox`. */
  id?: string;
  className?: string;
}

/** An on/off field of a react-hook-form form (a checkbox with its label, `dn-checkbox`). */
const Checkbox = <TFieldValues extends FieldValues>({
  name,
  label,
  rules,
  control,
  help,
  helpText,
  disabled,
  id,
  className,
}: ICheckbox<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();
  const error: FieldError | undefined = get(errors, name);

  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field }) => (
        <CheckboxField
          id={id ?? `${name}-checkbox`}
          label={label}
          help={help ?? helpText}
          error={error ? (typeof error.message === "string" && error.message) || " " : undefined}
          disabled={disabled}
          className={className}
          ref={field.ref}
          checked={Boolean(field.value)}
          onBlur={field.onBlur}
          onChange={(event) => field.onChange(event.target.checked)}
          aria-required={rules?.required ? true : undefined}
        />
      )}
    />
  );
};

export default Checkbox;
