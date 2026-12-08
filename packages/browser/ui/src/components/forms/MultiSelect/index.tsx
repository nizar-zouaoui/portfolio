import { useCallback, useEffect, useRef, useState } from "react";
import {
  Control,
  Controller,
  FieldError,
  FieldPathByValue,
  FieldValues,
  get,
  PathValue,
  RegisterOptions,
  useFormContext,
} from "react-hook-form";

import { ISelectOption } from "../Select";

/** The paths of a form whose value is a list of option values. */
type ListPath<TFieldValues extends FieldValues> = FieldPathByValue<
  TFieldValues,
  string[]
>;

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
  size?: "sm" | "md" | "lg";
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

const MultiSelect = <
  TFieldValues extends FieldValues,
  TName extends ListPath<TFieldValues> = ListPath<TFieldValues>,
>({
  name,
  label,
  placeholder = "Select values",
  options,
  control,
  rules,
  defaultValue = noSelection<TFieldValues, TName>(),
  size = "md",
}: IMultiSelect<TFieldValues, TName>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (
      wrapperRef.current &&
      !wrapperRef.current.contains(event.target as Node)
    ) {
      setIsOpen(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("click", handleClickOutside);
    }
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, [isOpen, handleClickOutside]);

  const required = rules?.required;
  const error: FieldError | undefined = get(errors, name);
  const hasError = !!error;
  const labelId = `${name}-label`;
  const comboboxId = `${name}-dropdown`;
  const listboxId = `${name}-listbox`;
  const optionId = (index: number) => `${name}-option-${index}`;

  // Enhanced size styles to match Input component
  const sizeStyles = {
    sm: "px-3 py-1.5 text-sm h-8",
    md: "px-3 py-2 text-sm h-10",
    lg: "px-4 py-3 text-base h-12",
  };

  // Enhanced label styles to match unified theme
  const labelStyles = `
    block mb-2 text-sm font-medium transition-colors duration-200
    ${
      hasError
        ? "text-error-600 dark:text-error-400"
        : "text-neutral-700 dark:text-neutral-300"
    }
  `.trim();

  // Enhanced dropdown styles to match unified theme
  const dropdownStyles = `
    relative block w-full rounded-lg transition-all duration-200 cursor-pointer border
    focus:outline-hidden focus:ring-2 focus:ring-offset-1
    ${sizeStyles[size]}
    ${
      hasError
        ? "border-error-500 bg-error-50 text-error-900 focus:border-error-500 focus:ring-error-500 dark:border-error-400 dark:bg-error-900 dark:text-error-100 dark:focus:border-error-400 dark:focus:ring-error-400"
        : "border-neutral-300 bg-white text-neutral-900 focus:border-primary-500 focus:ring-primary-500 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 dark:focus:border-primary-400 dark:focus:ring-primary-400"
    }
  `.trim();

  return (
    <>
      <div ref={wrapperRef} className="relative">
        {label && (
          <span id={labelId} className={labelStyles}>
            {label}
            {required ? (
              <span
                aria-hidden="true"
                className="text-error-600 dark:text-error-400"
              >
                {" "}
                *
              </span>
            ) : null}
          </span>
        )}
        <Controller
          name={name}
          control={control}
          defaultValue={defaultValue}
          rules={rules}
          render={({ field }) => {
            // The form value may be undefined (no default): treat as empty.
            const value: string[] = Array.isArray(field.value)
              ? field.value
              : [];
            const toggle = (optionValue: string) =>
              field.onChange(
                value.includes(optionValue)
                  ? value.filter((val) => val !== optionValue)
                  : [...value, optionValue]
              );

            return (
              <>
                <div
                  id={comboboxId}
                  className={dropdownStyles}
                  role="combobox"
                  aria-expanded={isOpen}
                  aria-haspopup="listbox"
                  aria-controls={listboxId}
                  aria-labelledby={label ? labelId : undefined}
                  aria-invalid={hasError}
                  aria-required={required ? true : undefined}
                  aria-activedescendant={
                    isOpen && options.length > 0
                      ? optionId(activeIndex)
                      : undefined
                  }
                  tabIndex={0}
                  onBlur={field.onBlur}
                  onClick={() => setIsOpen((prev) => !prev)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setIsOpen(false);
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      if (!isOpen) setIsOpen(true);
                      else
                        setActiveIndex((i) =>
                          Math.min(i + 1, options.length - 1)
                        );
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setActiveIndex((i) => Math.max(i - 1, 0));
                    } else if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (isOpen && options[activeIndex])
                        toggle(options[activeIndex].value);
                      else setIsOpen(true);
                    }
                  }}
                >
                  <div className="flex justify-between items-center h-full">
                    <div className="flex items-center flex-wrap gap-1 flex-1 min-h-0">
                      {value.length > 0 ? (
                        options
                          .filter((option) => value.includes(option.value))
                          .map((option) => (
                            <span
                              className="bg-primary-100 dark:bg-primary-800 text-primary-800 dark:text-primary-100 rounded-md px-2 py-0.5 text-xs font-medium"
                              key={option.value}
                            >
                              {option.label}
                            </span>
                          ))
                      ) : (
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {placeholder}
                        </span>
                      )}
                    </div>
                    <span aria-hidden="true" className="ml-2 shrink-0">
                      {isOpen ? "▲" : "▼"}
                    </span>
                  </div>
                </div>
                {isOpen && (
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-multiselectable="true"
                    aria-labelledby={label ? labelId : undefined}
                    className={`absolute top-full left-0 right-0 mt-1 rounded-lg border shadow-lg max-h-40 overflow-y-auto z-10
                  ${
                    hasError
                      ? "bg-error-50 border-error-200 dark:bg-error-900 dark:border-error-700"
                      : "bg-white border-neutral-200 dark:bg-neutral-800 dark:border-neutral-700"
                  }`}
                  >
                    {options.map((option, index) => {
                      const selected = value.includes(option.value);
                      return (
                        <li
                          key={option.value}
                          id={optionId(index)}
                          role="option"
                          aria-selected={selected}
                          onClick={() => toggle(option.value)}
                          onMouseEnter={() => setActiveIndex(index)}
                          className={`mx-1 my-1 px-3 py-2 cursor-pointer rounded-sm transition-colors duration-200 text-sm
                      ${index === activeIndex ? "ring-2 ring-primary-500" : ""}
                      ${
                        selected
                          ? "bg-primary-100 text-primary-800 dark:bg-primary-800 dark:text-primary-100"
                          : "hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300"
                      }`}
                        >
                          {option.label}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            );
          }}
        />
      </div>
      {hasError && (
        <span
          role="alert"
          className="field-error mt-1"
        >
          {error?.message as string}
        </span>
      )}
    </>
  );
};

export default MultiSelect;
