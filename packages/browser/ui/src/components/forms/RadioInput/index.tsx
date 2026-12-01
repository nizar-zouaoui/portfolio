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

import { FieldError as FieldErrorText, RequiredMark } from "../Field";

interface RadioOption {
  label: string;
  value: string | number;
}

interface IRadioInput<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label?: string;
  options: RadioOption[];
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  defaultValue?: TFieldValues[Path<TFieldValues>];
  direction?: "horizontal" | "vertical";
}

const RadioInput = <TFieldValues extends FieldValues>({
  name,
  label,
  options,
  rules,
  control,
  defaultValue,
  direction = "vertical",
}: IRadioInput<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();

  const required = rules?.required;
  const inputId = `${name}-radio`;
  const error: FieldError | undefined = get(errors, name);
  const hasError = !!error;
  const labelId = `${inputId}-label`;

  return (
    <div className="field">
      {label && (
        <span id={labelId} className="field-label">
          {label}
          {required ? <RequiredMark /> : null}
        </span>
      )}

      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={rules}
        render={({ field }) => (
          <div
            role="radiogroup"
            aria-labelledby={label ? labelId : undefined}
            aria-required={required ? true : undefined}
            className={`flex ${
              direction === "horizontal"
                ? "flex-row flex-wrap gap-x-4 gap-y-2"
                : "flex-col gap-2"
            }`}
          >
            {options.map((option) => {
              const optionId = `${inputId}-${option.value}`;
              return (
                <label
                  key={option.value}
                  htmlFor={optionId}
                  className="field-check"
                >
                  <input
                    id={optionId}
                    type="radio"
                    name={field.name}
                    onBlur={field.onBlur}
                    value={option.value}
                    checked={field.value === option.value}
                    onChange={() => field.onChange(option.value)}
                    className="field-checkbox"
                    aria-describedby={hasError ? `${inputId}-error` : undefined}
                  />
                  {option.label}
                </label>
              );
            })}
          </div>
        )}
      />

      {hasError && (
        <FieldErrorText id={inputId}>{error?.message as string}</FieldErrorText>
      )}
    </div>
  );
};

export default RadioInput;
