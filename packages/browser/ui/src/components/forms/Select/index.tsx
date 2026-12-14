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

import { SelectField, SelectOption } from "./SelectField";
import { describedBy, Field } from "../Field/parts";

export type ISelectOption = { value: string; label: string };

interface ISelect<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label?: string;
  /** The first option, disabled and chosen until a choice is made ("Choose a status"). */
  placeholder?: string;
  options: ISelectOption[];
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  defaultValue?: TFieldValues[Path<TFieldValues>];
  /** md (40, default) or lg (48, phones). */
  size?: "md" | "lg";
  help?: React.ReactNode;
  optional?: boolean;
  disabled?: boolean;
  /** The control's id; default `<name>-select`. */
  id?: string;
  /** Classes of the field (`dn-field`). */
  className?: string;
  /** Classes of the select's box (`dn-select`): a static state such as `is-focus`. */
  boxClassName?: string;
}

/** A select of a react-hook-form form: label, the select in its box, then help or error. */
const Select = <TFieldValues extends FieldValues>({
  label,
  name,
  placeholder,
  options,
  control,
  rules,
  defaultValue,
  size = "md",
  help,
  optional,
  disabled,
  id,
  className,
  boxClassName,
}: ISelect<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();

  const selectId = id ?? `${name}-select`;
  const required = Boolean(rules?.required);
  const error: FieldError | undefined = get(errors, name);
  const message = error ? (typeof error.message === "string" && error.message) || " " : undefined;

  return (
    <Field
      id={selectId}
      label={label}
      required={required}
      optional={optional}
      help={help}
      error={message}
      className={className}
    >
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={rules}
        render={({ field }) => (
          <SelectField
            id={selectId}
            size={size}
            className={boxClassName}
            disabled={disabled}
            ref={field.ref}
            onBlur={field.onBlur}
            onChange={field.onChange}
            // always controlled: no uncontrolled-to-controlled warning
            value={field.value ?? ""}
            invalid={Boolean(error)}
            aria-describedby={describedBy(selectId, { help, error: message })}
            aria-required={required || undefined}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <SelectOption key={option.value} value={option.value} label={option.label} />
            ))}
          </SelectField>
        )}
      />
    </Field>
  );
};

export default Select;
