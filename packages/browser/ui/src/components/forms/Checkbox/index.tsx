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

import { CheckboxField } from "../Field";

interface ICheckbox<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  label: string;
  rules?: Omit<
    RegisterOptions<TFieldValues, Path<TFieldValues>>,
    "setValueAs" | "disabled" | "valueAsNumber" | "valueAsDate"
  >;
  control: Control<TFieldValues>;
  helpText?: string;
  disabled?: boolean;
}

/** An on/off field of a react-hook-form form (a checkbox with its label). */
const Checkbox = <TFieldValues extends FieldValues>({
  name,
  label,
  rules,
  control,
  helpText,
  disabled,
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
          id={`${name}-checkbox`}
          label={label}
          help={helpText}
          error={error?.message as string | undefined}
          disabled={disabled}
          name={field.name}
          ref={field.ref}
          checked={Boolean(field.value)}
          onBlur={field.onBlur}
          onChange={(event) => field.onChange(event.target.checked)}
        />
      )}
    />
  );
};

export default Checkbox;
