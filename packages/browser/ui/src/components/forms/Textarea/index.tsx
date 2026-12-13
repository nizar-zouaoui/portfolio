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

import { characterCount, TextareaField } from "./TextareaField";
import { describedBy, Field } from "../Field/parts";

interface ITextarea<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label?: string;
  placeholder?: string;
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  defaultValue?: TFieldValues[Path<TFieldValues>];
  help?: React.ReactNode;
  /** @deprecated Use `help`. */
  helpText?: string;
  optional?: boolean;
  rows?: number;
  maxLength?: number;
  /** With `maxLength`: the count on the help line ("38 / 500 characters"). */
  showCount?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** The control's id; default `<name>-textarea`. */
  id?: string;
  /** Classes of the field (`dn-field`). */
  className?: string;
  /** Classes of the textarea's box (`dn-textarea`): a static state such as `is-focus`. */
  boxClassName?: string;
}

/** A multi-line text field of a react-hook-form form, in the shared field look. */
const Textarea = <TFieldValues extends FieldValues>({
  name,
  label,
  placeholder,
  rules,
  control,
  defaultValue,
  help,
  helpText,
  optional,
  rows = 4,
  maxLength,
  showCount = false,
  disabled,
  readOnly,
  id,
  className,
  boxClassName,
}: ITextarea<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();
  const textareaId = id ?? `${name}-textarea`;
  const required = Boolean(rules?.required);
  const error: FieldError | undefined = get(errors, name);
  const message = error ? (typeof error.message === "string" && error.message) || " " : undefined;
  const helpContent = help ?? helpText;

  return (
    <Controller
      name={name}
      control={control}
      defaultValue={defaultValue}
      rules={rules}
      render={({ field }) => {
        const text = typeof field.value === "string" ? field.value : "";
        const count = showCount && maxLength !== undefined ? characterCount(text, maxLength) : undefined;
        return (
          <Field
            id={textareaId}
            label={label}
            required={required}
            optional={optional}
            help={helpContent}
            error={message}
            count={count}
            className={className}
          >
            <TextareaField
              id={textareaId}
              rows={rows}
              maxLength={maxLength}
              disabled={disabled}
              readOnly={readOnly}
              placeholder={placeholder}
              className={boxClassName}
              ref={field.ref}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value ?? ""}
              invalid={Boolean(error)}
              aria-describedby={describedBy(textareaId, { help: helpContent, error: message, count })}
              aria-required={required || undefined}
            />
          </Field>
        );
      }}
    />
  );
};

export default Textarea;
