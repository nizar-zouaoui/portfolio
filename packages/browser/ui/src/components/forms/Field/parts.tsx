import React from "react";

import Icon from "../../Icon";
import { cx } from "../../../utils/classNames";

/**
 * The parts of every form field of both apps (`dn-field`): the label with
 * its required star or "(optional)", the control, and under it the help
 * text, the help with a count (`dn-field__meta`), or the error that replaces
 * them. The control points at what is shown under it with
 * `aria-describedby` (see `describedBy`).
 */

export const helpId = (id: string) => `${id}-help`;
export const errorId = (id: string) => `${id}-error`;
/** The id of the help-and-count line. */
export const metaId = (id: string) => `${id}-meta`;

/**
 * The `aria-describedby` of a field's control: the error when there is one
 * (it replaces the help), else the help-and-count line, else the help.
 */
export const describedBy = (
  id: string,
  {
    help,
    error,
    count,
  }: { help?: React.ReactNode; error?: React.ReactNode; count?: React.ReactNode },
) => {
  if (error) return errorId(id);
  if (count !== undefined && count !== null) return metaId(id);
  if (help) return helpId(id);
  return undefined;
};

/** The red star of a required field, hidden from screen readers (the control has `aria-required`). */
export const RequiredMark = () => (
  <span className="dn-field__required" aria-hidden="true">
    *
  </span>
);

/** "(optional)" in words, after the label. */
export const OptionalMark = () => <span className="dn-field__optional">(optional)</span>;

export const FieldLabel: React.FC<{
  htmlFor?: string;
  id?: string;
  required?: boolean;
  optional?: boolean;
  /** "span" for a control that is not labelable (a combobox button named by `aria-labelledby`). */
  as?: "label" | "span";
  children: React.ReactNode;
}> = ({ htmlFor, id, required, optional, as = "label", children }) => {
  const marks = (
    <>
      {children}
      {required && <RequiredMark />}
      {optional && !required && <OptionalMark />}
    </>
  );
  return as === "span" ? (
    <span className="dn-field__label" id={id}>
      {marks}
    </span>
  ) : (
    <label className="dn-field__label" htmlFor={htmlFor} id={id}>
      {marks}
    </label>
  );
};

export const FieldHelp: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <p className="dn-field__help" id={helpId(id)}>
    {children}
  </p>
);

/** The error under a control: an icon and the sentence, announced (`role="alert"`). */
export const FieldError: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <p className="dn-field__error" id={errorId(id)} role="alert">
    <Icon name="alert" />
    <span>{children}</span>
  </p>
);

/** What a field shows under its control: the error, or the help with a count, or the help. */
export const FieldMessages: React.FC<{
  id: string;
  help?: React.ReactNode;
  error?: React.ReactNode;
  count?: React.ReactNode;
}> = ({ id, help, error, count }) => {
  if (error) return <FieldError id={id}>{error}</FieldError>;
  if (count !== undefined && count !== null)
    return (
      <div className="dn-field__meta" id={metaId(id)}>
        {help && <p className="dn-field__help">{help}</p>}
        <span className="dn-field__count">{count}</span>
      </div>
    );
  if (help) return <FieldHelp id={id}>{help}</FieldHelp>;
  return null;
};

export interface IField {
  /** The control's id: the label points at it, help and error ids derive from it. */
  id: string;
  label?: React.ReactNode;
  /** The red star (put `aria-required` on the control). */
  required?: boolean;
  /** "(optional)" after the label; never together with required in one form. */
  optional?: boolean;
  help?: React.ReactNode;
  error?: React.ReactNode;
  /** A count on the help line ("38 / 500 characters"). */
  count?: React.ReactNode;
  /** The label's id, for a control named by `aria-labelledby`. */
  labelId?: string;
  /** "span" when the control is not labelable (see FieldLabel). */
  labelAs?: "label" | "span";
  className?: string;
  children: React.ReactNode;
}

/** Label, control, then help, count or error, in that order (`dn-field`). */
export const Field: React.FC<IField> = ({
  id,
  label,
  required,
  optional,
  help,
  error,
  count,
  labelId,
  labelAs,
  className,
  children,
}) => (
  <div className={cx("dn-field", className)}>
    {label && (
      <FieldLabel htmlFor={labelAs === "span" ? undefined : id} id={labelId} as={labelAs} required={required} optional={optional}>
        {label}
      </FieldLabel>
    )}
    {children}
    <FieldMessages id={id} help={help} error={error} count={count} />
  </div>
);

/** Fields stacked in a form, 24px apart (`dn-fields`). */
export const Fields = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-fields", className)} {...rest}>
    {children}
  </div>
);

/**
 * The class of a text field's control.
 *
 * @deprecated A control now sits in its box (`dn-input`, `dn-select`,
 * `dn-textarea`): use TextField, SelectField or TextareaField.
 */
export const controlClasses = (invalid?: boolean, extra = "") =>
  cx("dn-input__control", invalid && "is-invalid", extra.trim() || undefined);
