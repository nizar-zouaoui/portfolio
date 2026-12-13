"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Control,
  Controller,
  FieldError as FormFieldError,
  FieldPathByValue,
  FieldValues,
  get,
  PathValue,
  RegisterOptions,
  useFormContext,
} from "react-hook-form";

import { errorId, Field } from "../Field/parts";
import type { ISelectOption } from "../Select";
import Icon from "../../Icon";
import { cx } from "../../../utils/classNames";

/** An id part made of a value: letters, digits, `-` and `_` only. */
const idPart = (value: string) => value.replace(/[^A-Za-z0-9_-]/g, "-");

export type MultiSelectFieldProps = {
  /** The visible label (a span naming the trigger and the list). */
  label: React.ReactNode;
  options: readonly ISelectOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  onBlur?: () => void;
  /** Shown while nothing is chosen ("Select statuses"). */
  placeholder?: string;
  required?: boolean;
  optional?: boolean;
  help?: React.ReactNode;
  error?: React.ReactNode;
  disabled?: boolean;
  /** The trigger's id; the label, list and option ids derive from it. */
  id?: string;
  /** Starts open (a preview of the open list). */
  defaultOpen?: boolean;
  /** Static state classes per option value (`is-hover`, `is-focus`), for previews. */
  optionStates?: Readonly<Record<string, string>>;
  /** The trigger gets this ref (react-hook-form focuses it on an error). */
  triggerRef?: React.Ref<HTMLButtonElement>;
  /** Classes of the field (`dn-field`). */
  className?: string;
  /** Classes of the multi-select (`dn-multiselect`): a static state such as `is-focus`. */
  boxClassName?: string;
};

/**
 * Several values from a short list (`dn-multiselect`): the chosen values as
 * tags with a remove button, then a combobox button that opens a listbox
 * of options with check marks. Keyboard: Enter, Space or Arrow down opens;
 * the arrows move; Enter or Space picks; Escape closes.
 */
export const MultiSelectField = ({
  label,
  options,
  value,
  onChange,
  onBlur,
  placeholder = "Select values",
  required = false,
  optional = false,
  help,
  error,
  disabled = false,
  id,
  defaultOpen = false,
  optionStates = {},
  triggerRef,
  className,
  boxClassName,
}: MultiSelectFieldProps) => {
  const generated = useId();
  const triggerId = id ?? `${generated}-multiselect`;
  const labelId = `${triggerId}-label`;
  const listId = `${triggerId}-list`;
  const optionId = (optionValue: string) => `${triggerId}-o-${idPart(optionValue)}`;
  const [open, setOpen] = useState(defaultOpen);
  const [active, setActive] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (event.target instanceof Node && root.current && !root.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);

  const toggle = (optionValue: string) =>
    onChange(
      value.includes(optionValue) ? value.filter((v) => v !== optionValue) : [...value, optionValue],
    );
  // In the order they were chosen.
  const chosen = value.flatMap((v) => options.filter((option) => option.value === v));
  const openWithKeyboard = () => {
    setOpen(true);
    setActive(0);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(null);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) openWithKeyboard();
      else setActive((index) => (index === null ? 0 : Math.min(index + 1, options.length - 1)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (open) setActive((index) => Math.max((index ?? 0) - 1, 0));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = active === null ? undefined : options[active];
      if (open && option) toggle(option.value);
      else if (!open) openWithKeyboard();
    }
  };

  const activeOption = open && active !== null ? options[active] : undefined;

  return (
    <Field
      id={triggerId}
      label={label}
      labelAs="span"
      labelId={labelId}
      required={required}
      optional={optional}
      help={help}
      error={error}
      className={className}
    >
      <div
        ref={root}
        className={cx(
          "dn-multiselect",
          open && "is-open",
          Boolean(error) && "is-invalid",
          disabled && "is-disabled",
          boxClassName,
        )}
      >
        <div className="dn-multiselect__box">
          {chosen.map((option) => (
            <span className="dn-multiselect__tag" key={option.value}>
              {option.label}
              <button
                type="button"
                className="dn-multiselect__remove"
                aria-label={`Remove ${option.label}`}
                title={`Remove ${option.label}`}
                disabled={disabled}
                onClick={() => toggle(option.value)}
              >
                <Icon name="x" strokeWidth="2" />
              </button>
            </span>
          ))}
          <button
            ref={triggerRef}
            type="button"
            className="dn-multiselect__trigger"
            id={triggerId}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            aria-labelledby={`${labelId} ${triggerId}`}
            aria-activedescendant={activeOption ? optionId(activeOption.value) : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId(triggerId) : undefined}
            aria-required={required || undefined}
            disabled={disabled}
            onClick={() => {
              setOpen((was) => !was);
              setActive(null);
            }}
            onKeyDown={onKeyDown}
            onBlur={onBlur}
          >
            {chosen.length > 0 ? (
              <span className="dn-sr-only">Add more</span>
            ) : (
              <span className="dn-multiselect__placeholder">{placeholder}</span>
            )}
            <Icon name="chevron-down" className="dn-multiselect__chevron" />
          </button>
        </div>
        {open && (
          <ul
            className="dn-multiselect__menu"
            id={listId}
            role="listbox"
            aria-multiselectable="true"
            aria-labelledby={labelId}
          >
            {options.map((option, index) => {
              const selected = value.includes(option.value);
              return (
                // The trigger keeps the focus and points at the active option
                // (aria-activedescendant): the keyboard works on the trigger.
                <li
                  key={option.value}
                  className={cx(
                    "dn-multiselect__option",
                    "dn-focus-inset",
                    index === active && "is-focus",
                    optionStates[option.value],
                  )}
                  role="option"
                  aria-selected={selected}
                  id={optionId(option.value)}
                  onClick={() => toggle(option.value)}
                  onMouseEnter={() => setActive(index)}
                >
                  {option.label}
                  {selected && <Icon name="check" className="dn-multiselect__check" />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Field>
  );
};

/** The paths of a form whose value is a list of option values. */
type ListPath<TFieldValues extends FieldValues> = FieldPathByValue<TFieldValues, string[]>;

interface IMultiSelect<
  TFieldValues extends FieldValues,
  TName extends ListPath<TFieldValues> = ListPath<TFieldValues>,
> {
  name: TName;
  label?: string;
  placeholder?: string;
  options: ISelectOption[];
  control: Control<TFieldValues>;
  rules?: Omit<
    RegisterOptions<TFieldValues, TName>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  defaultValue?: PathValue<TFieldValues, TName>;
  /** @deprecated The multi-select has one size. */
  size?: "sm" | "md" | "lg";
  help?: React.ReactNode;
  optional?: boolean;
  disabled?: boolean;
  /** The trigger's id; default `<name>-multiselect`. */
  id?: string;
  className?: string;
  boxClassName?: string;
  defaultOpen?: boolean;
  optionStates?: Readonly<Record<string, string>>;
}

/**
 * No option selected. `name` only accepts paths whose value is a `string[]`,
 * so the field's value type is `string[]` or a narrower list type; TypeScript
 * cannot prove for a generic form that an empty list is one, so this one
 * assertion narrows `string[]` to it (an empty list fits every list type but
 * a fixed-length tuple, which a multi-select field never is).
 */
const noSelection = <TFieldValues extends FieldValues, TName extends ListPath<TFieldValues>>() => {
  const empty: string[] = [];
  return empty as PathValue<TFieldValues, TName>;
};

/** A multi-select of a react-hook-form form; the value is the list of chosen option values. */
const MultiSelect = <
  TFieldValues extends FieldValues,
  TName extends ListPath<TFieldValues> = ListPath<TFieldValues>,
>({
  name,
  label,
  placeholder,
  options,
  control,
  rules,
  defaultValue = noSelection<TFieldValues, TName>(),
  help,
  optional,
  disabled,
  id,
  className,
  boxClassName,
  defaultOpen,
  optionStates,
}: IMultiSelect<TFieldValues, TName>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();
  const error: FormFieldError | undefined = get(errors, name);

  return (
    <Controller
      name={name}
      control={control}
      defaultValue={defaultValue}
      rules={rules}
      render={({ field }) => (
        <MultiSelectField
          id={id ?? `${name}-multiselect`}
          label={label}
          options={options}
          // The form value may be undefined (no default): treat as empty.
          value={Array.isArray(field.value) ? field.value : []}
          onChange={field.onChange}
          onBlur={field.onBlur}
          triggerRef={field.ref}
          placeholder={placeholder}
          required={Boolean(rules?.required)}
          optional={optional}
          help={help}
          error={error ? (typeof error.message === "string" && error.message) || " " : undefined}
          disabled={disabled}
          className={className}
          boxClassName={boxClassName}
          defaultOpen={defaultOpen}
          optionStates={optionStates}
        />
      )}
    />
  );
};

export default MultiSelect;
