import React from "react";

/**
 * The shared parts of every form field in both apps: one label style, the
 * required marker, help text and error text in one place, and one look and
 * height for text fields, selects and text areas (stylesheet classes
 * `field-*`). The react-hook-form fields (Input, Select, Textarea, Checkbox,
 * RadioInput) are built from these; a form that keeps its values in plain
 * state uses them directly (`Field` with `TextField`, `SelectField`,
 * `TextareaField`, `CheckboxField`).
 */

export const helpId = (id: string) => `${id}-help`;
export const errorId = (id: string) => `${id}-error`;

/** The `aria-describedby` of a field: its error and its help, when shown. */
export const describedBy = (
  id: string,
  { help, error }: { help?: React.ReactNode; error?: React.ReactNode },
) =>
  [error ? errorId(id) : null, help ? helpId(id) : null]
    .filter(Boolean)
    .join(" ") || undefined;

export const RequiredMark = () => (
  <span aria-hidden="true" className="field-required">
    *
  </span>
);

export const FieldLabel: React.FC<{
  htmlFor?: string;
  id?: string;
  required?: boolean;
  children: React.ReactNode;
}> = ({ htmlFor, id, required, children }) => (
  <label htmlFor={htmlFor} id={id} className="field-label">
    {children}
    {required && <RequiredMark />}
  </label>
);

export const FieldHelp: React.FC<{ id: string; children: React.ReactNode }> = ({
  id,
  children,
}) => (
  <p id={helpId(id)} className="field-help">
    {children}
  </p>
);

export const FieldError: React.FC<{
  id: string;
  children: React.ReactNode;
}> = ({ id, children }) => (
  <p id={errorId(id)} className="field-error" role="alert" aria-live="polite">
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      <path
        fillRule="evenodd"
        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
        clipRule="evenodd"
      />
    </svg>
    <span>{children}</span>
  </p>
);

export interface IField {
  /** The control's id: the label points at it, help and error derive from it. */
  id: string;
  label?: React.ReactNode;
  required?: boolean;
  help?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Label, control, help and error of one field, in that order. */
export const Field: React.FC<IField> = ({
  id,
  label,
  required,
  help,
  error,
  className = "",
  children,
}) => (
  <div className={`field ${className}`.trim()}>
    {label && (
      <FieldLabel htmlFor={id} required={required}>
        {label}
      </FieldLabel>
    )}
    {children}
    {help && !error && <FieldHelp id={id}>{help}</FieldHelp>}
    {error && <FieldError id={id}>{error}</FieldError>}
  </div>
);

/** The classes of a text field, select or text area. */
export const controlClasses = (invalid?: boolean, extra = "") =>
  `field-control ${invalid ? "field-control-invalid" : ""} ${extra}`
    .replace(/\s+/g, " ")
    .trim();

type ControlProps = { invalid?: boolean };

export const TextField = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & ControlProps
>(({ invalid, className = "", ...rest }, ref) => (
  <input
    ref={ref}
    className={controlClasses(invalid, className)}
    aria-invalid={invalid || undefined}
    {...rest}
  />
));
TextField.displayName = "TextField";

export const SelectField = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & ControlProps
>(({ invalid, className = "", children, ...rest }, ref) => (
  <select
    ref={ref}
    className={controlClasses(invalid, `field-select ${className}`)}
    aria-invalid={invalid || undefined}
    {...rest}
  >
    {children}
  </select>
));
SelectField.displayName = "SelectField";

export const TextareaField = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & ControlProps
>(({ invalid, className = "", rows = 4, ...rest }, ref) => (
  <textarea
    ref={ref}
    rows={rows}
    className={controlClasses(invalid, `field-textarea ${className}`)}
    aria-invalid={invalid || undefined}
    {...rest}
  />
));
TextareaField.displayName = "TextareaField";

/** A checkbox with its label on the right (also used as an on/off switch). */
export const CheckboxField = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
    label: React.ReactNode;
    help?: React.ReactNode;
    error?: React.ReactNode;
  }
>(({ id, label, help, error, className = "", ...rest }, ref) => {
  const fallbackId = React.useId();
  const inputId = id ?? fallbackId;
  return (
    <div className={`field ${className}`.trim()}>
      <label htmlFor={inputId} className="field-check">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className="field-checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, { help, error })}
          {...rest}
        />
        <span>{label}</span>
      </label>
      {help && !error && <FieldHelp id={inputId}>{help}</FieldHelp>}
      {error && <FieldError id={inputId}>{error}</FieldError>}
    </div>
  );
});
CheckboxField.displayName = "CheckboxField";

/** An on/off setting: a checkbox announced as a switch, in the shared look. */
export const SwitchField = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof CheckboxField>
>(({ checked, ...rest }, ref) => (
  <CheckboxField
    ref={ref}
    role="switch"
    checked={checked}
    aria-checked={checked}
    {...rest}
  />
));
SwitchField.displayName = "SwitchField";
