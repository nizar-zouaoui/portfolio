import React from "react";

import { cx } from "../../../utils/classNames";

export type TextareaFieldProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Flags the control `aria-invalid`. */
  invalid?: boolean;
  /** Classes of the box (`dn-textarea`), the component's root. */
  className?: string;
};

/**
 * A multi-line text field (`dn-textarea`): the `<textarea>` in its box, four
 * rows by default. The ref and every textarea prop go to the `<textarea>`.
 */
export const TextareaField = React.forwardRef<HTMLTextAreaElement, TextareaFieldProps>(
  ({ invalid, className, rows = 4, ...rest }, ref) => (
    <div className={cx("dn-textarea", className)}>
      <textarea
        ref={ref}
        className="dn-textarea__control"
        rows={rows}
        aria-invalid={invalid || undefined}
        {...rest}
      />
    </div>
  ),
);
TextareaField.displayName = "TextareaField";

/** The count of a text with a maximum: "38 / 500 characters". */
export const characterCount = (text: string, max: number) => `${text.length} / ${max} characters`;
