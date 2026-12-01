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

export type ISelectOption = { value: string; label: string };

interface ISelect<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label?: string;
  displayName?: string;
  placeholder?: string;
  options: ISelectOption[]; // Array of options for the select
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  defaultValue?: TFieldValues[Path<TFieldValues>];
  size?: "sm" | "md" | "lg";
  helpText?: string;
}

const Select = <TFieldValues extends FieldValues>({
  label,
  name,
  placeholder,
  options,
  control,
  rules,
  defaultValue,
  size = "md",
  helpText,
}: ISelect<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();

  const selectId = `${name}-select`;
  const required = rules?.required;
  const error: FieldError | undefined = get(errors, name);
  const hasError = !!error;

  // `size` is kept for callers; every field has one height and look.
  void size;

  return (
    <div className="field">
      {label && (
        <FieldLabel htmlFor={selectId} required={!!required}>
          {label}
        </FieldLabel>
      )}
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={rules}
        render={({ field }) => (
          <select
            id={selectId}
            className={controlClasses(hasError, "field-select")}
            {...field}
            // always controlled: no uncontrolled-to-controlled warning
            value={field.value ?? ""}
            aria-describedby={describedBy(selectId, {
              help: helpText,
              error: hasError,
            })}
            aria-invalid={hasError}
            aria-required={required ? true : undefined}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option, idx) => (
              <option
                key={`${option.value}-${idx}`}
                value={option.value}
                label={option.label}
              >
                {option.label}
              </option>
            ))}
          </select>
        )}
      />
      {helpText && !hasError && <FieldHelp id={selectId}>{helpText}</FieldHelp>}
      {hasError && (
        <FieldErrorText id={selectId}>{error?.message as string}</FieldErrorText>
      )}
    </div>
  );
};

export default Select;
