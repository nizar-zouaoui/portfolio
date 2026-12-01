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
  helpText?: string;
  rows?: number;
  maxLength?: number;
  disabled?: boolean;
}

/** A multi-line text field of a react-hook-form form, in the shared field look. */
const Textarea = <TFieldValues extends FieldValues>({
  name,
  label,
  placeholder,
  rules,
  control,
  defaultValue,
  helpText,
  rows = 4,
  maxLength,
  disabled,
}: ITextarea<TFieldValues>) => {
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();
  const id = `${name}-textarea`;
  const required = rules?.required;
  const error: FieldError | undefined = get(errors, name);
  const hasError = !!error;

  return (
    <div className="field">
      {label && (
        <FieldLabel htmlFor={id} required={!!required}>
          {label}
        </FieldLabel>
      )}
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={rules}
        render={({ field }) => (
          <textarea
            id={id}
            rows={rows}
            maxLength={maxLength}
            disabled={disabled}
            placeholder={placeholder}
            className={controlClasses(hasError, "field-textarea")}
            {...field}
            value={field.value ?? ""}
            aria-describedby={describedBy(id, {
              help: helpText,
              error: hasError,
            })}
            aria-invalid={hasError}
            aria-required={required ? true : undefined}
          />
        )}
      />
      {helpText && !hasError && <FieldHelp id={id}>{helpText}</FieldHelp>}
      {hasError && (
        <FieldErrorText id={id}>{error?.message as string}</FieldErrorText>
      )}
    </div>
  );
};

export default Textarea;
