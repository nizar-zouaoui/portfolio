import React from "react";

import { cx } from "../../utils/classNames";

export interface ICard extends React.HTMLAttributes<HTMLElement> {
  /** The element: a plain box, a `section` (name it with `aria-labelledby`) or an `article`. */
  as?: "div" | "section" | "article";
  /** default 24, "roomy" 28, "none" for a card made of header, body and footer (`dn-card--flush`). */
  padding?: "default" | "roomy" | "none";
  /** Radius 16: the patient's appointment card and phone cards. */
  round?: boolean;
  /** Level 2 shadow on hover: only when the whole card is one link or button. */
  hover?: boolean;
  /** Label and value rows with a 180px label column, for long labels. */
  termsWide?: boolean;
}

/**
 * The one card of both apps (`dn-card`): surface ground, 14px radius, a 1px
 * line and the level 1 shadow. A structured card is made of CardHeader,
 * CardBody (rows of CardRow) and CardFooter with `padding="none"`.
 */
const Card: React.FC<ICard> = ({
  as: Tag = "div",
  padding = "default",
  round = false,
  hover = false,
  termsWide = false,
  className,
  children,
  ...rest
}) => (
  <Tag
    className={cx(
      "dn-card",
      padding === "roomy" && "dn-card--roomy",
      padding === "none" && "dn-card--flush",
      round && "dn-card--round",
      hover && "dn-card--hover",
      termsWide && "dn-card--terms-wide",
      className,
    )}
    {...rest}
  >
    {children}
  </Tag>
);

/**
 * A card's header (`dn-card__header`): the title (an h3 by default), an
 * optional badge, and actions at the right (sm buttons), with a line below.
 */
export const CardHeader = ({
  title,
  titleId,
  headingLevel = 3,
  badge,
  actions,
  className,
  children,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "title"> & {
  title: React.ReactNode;
  /** The title's id, for the card's `aria-labelledby`. */
  titleId?: string;
  headingLevel?: 2 | 3 | 4;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) => {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={cx("dn-card__header", className)} {...rest}>
      <Heading className="dn-card__title" id={titleId}>
        {title}
      </Heading>
      {badge}
      {children}
      {actions && <div className="dn-card__actions">{actions}</div>}
    </div>
  );
};

/**
 * The label and value rows of a card (`dn-card__body`, a `<dl>`). With
 * `as="div"` the body holds its own `<dl>` and more (a paragraph under the rows).
 */
export const CardBody = ({
  as: Tag = "dl",
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLElement> & { as?: "dl" | "div" }) => (
  <Tag className={cx("dn-card__body", className)} {...rest}>
    {children}
  </Tag>
);

/** One row of a card's body: a term and its value. */
export const CardRow = ({
  term,
  children,
  className,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { term: React.ReactNode }) => (
  <div className={cx("dn-card__row", className)} {...rest}>
    <dt className="dn-card__term">{term}</dt>
    <dd className="dn-card__def">{children}</dd>
  </div>
);

/** A card's footer (`dn-card__footer`): buttons at the right on a quiet ground, a line above. */
export const CardFooter = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-card__footer", className)} {...rest}>
    {children}
  </div>
);

export default Card;
