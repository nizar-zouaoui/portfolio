import React from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

/**
 * The layout of a form (`dn-form` and its parts): a card at most 576px wide
 * with a header, sections of stacked fields, two-column rows and the actions
 * row; or `plain`, without the card, inside a dialog. Fields themselves are
 * Field, Input, Select and the rest; their stack is `Fields`.
 *
 *   <Form titleId="add-t">
 *     <FormHeader title="Add patient" titleId="add-t" />
 *     <FormBody>
 *       <FormSection title="Details" titleId="add-s1"><Fields>...</Fields></FormSection>
 *     </FormBody>
 *     <FormActions>...</FormActions>
 *   </Form>
 */

export type FormProps = React.FormHTMLAttributes<HTMLFormElement> & {
  /** No card: the form inside a dialog or another card (`dn-form--plain`). */
  plain?: boolean;
  /** The id of the form's title, which names it (`aria-labelledby`). */
  titleId?: string;
  /**
   * `section`: the same card for a block that holds no form of its own (an
   * Account card, a choice of links) or that holds a form (a block with a
   * second form inside). Form-only props are then left out.
   */
  as?: "form" | "section";
};

/** The form element (`dn-form`). Browser validation is off by default: the form shows its own errors. */
export const Form = React.forwardRef<HTMLFormElement, FormProps>(
  ({ plain = false, titleId, className, noValidate = true, as = "form", children, ...rest }, ref) => {
    const classes = cx("dn-form", plain && "dn-form--plain", className);
    if (as === "section") {
      const { id, style, hidden, "aria-label": label } = rest;
      return (
        <section id={id} style={style} hidden={hidden} aria-label={label} className={classes} aria-labelledby={titleId}>
          {children}
        </section>
      );
    }
    return (
      <form ref={ref} className={classes} aria-labelledby={titleId} noValidate={noValidate} {...rest}>
        {children}
      </form>
    );
  },
);
Form.displayName = "Form";

/** The form's header: an optional icon tile, the title (an h2) and one sub-line. */
export const FormHeader = ({
  title,
  titleId,
  description,
  icon,
  center = false,
  headingLevel = 2,
  badge,
  className,
}: {
  title: React.ReactNode;
  titleId?: string;
  description?: React.ReactNode;
  /** A status Badge beside the title (the practice's "Active"); the two wrap together. */
  badge?: React.ReactNode;
  /** A 48px tile with a 24px icon (sign-in), usually with `center`. */
  icon?: IconName;
  center?: boolean;
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) => {
  const Heading = `h${headingLevel}` as const;
  return (
    <header className={cx("dn-form__header", center && "dn-form__header--center", className)}>
      {icon && (
        // Decorative; the stylesheet sizes the icon (24px in the 48px tile).
        <span className="dn-form__icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
      )}
      {badge ? (
        <div className="flex flex-wrap items-center gap-3">
          <Heading className="dn-form__title" id={titleId}>
            {title}
          </Heading>
          {badge}
        </div>
      ) : (
        <Heading className="dn-form__title" id={titleId}>
          {title}
        </Heading>
      )}
      {description && <p className="dn-form__description">{description}</p>}
    </header>
  );
};

/** The sections of a form, 32px apart (`dn-form__body`). */
export const FormBody = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-form__body", className)} {...rest}>
    {children}
  </div>
);

/** A section of a form, named by its heading (an h3). */
export const FormSection = ({
  title,
  titleId,
  description,
  className,
  children,
  ...rest
}: Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  title: React.ReactNode;
  /** The heading's id; the section points at it (`aria-labelledby`). */
  titleId: string;
  description?: React.ReactNode;
}) => (
  <section className={cx("dn-form__section", className)} aria-labelledby={titleId} {...rest}>
    <h3 className="dn-form__section-title" id={titleId}>
      {title}
    </h3>
    {description && <p className="dn-form__section-description">{description}</p>}
    {children}
  </section>
);

/** Two fields side by side, one column on phones (`dn-form__row`). */
export const FormRow = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-form__row", className)} {...rest}>
    {children}
  </div>
);

/** A control with its button beside it (`dn-form__inline`). */
export const FormInline = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-form__inline", className)} {...rest}>
    {children}
  </div>
);

/** The actions row: secondary first, the main action last, at the right; on phones stacked full width. */
export const FormActions = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-form__actions", className)} {...rest}>
    {children}
  </div>
);

/** A tip box beside or under a form (`dn-form__tip`, a note): a title and a short list. */
export const FormTip = ({
  title,
  items,
  className,
}: {
  title: React.ReactNode;
  items: readonly React.ReactNode[];
  className?: string;
}) => (
  <div className={cx("dn-form__tip", className)} role="note">
    <p className="dn-form__tip-title">{title}</p>
    <ul className="dn-form__tip-list">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  </div>
);
