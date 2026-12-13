import React from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export type FeatureCardProps = Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  /** One icon of the set, in the 52px tinted tile. */
  icon: IconName;
  /** Three to five words, sentence case, no full stop (an `h3`). */
  title: React.ReactNode;
  /** One or two sentences. */
  children: React.ReactNode;
};

/**
 * A landing card that sells one thing (`dn-feature`): an icon tile, a title
 * and a sentence. Not a link: the one action goes under the row.
 */
const FeatureCard = ({ icon, title, children, className, ...rest }: FeatureCardProps) => (
  <article className={cx("dn-feature", className)} {...rest}>
    <span className="dn-feature__icon" aria-hidden="true">
      <Icon name={icon} />
    </span>
    <h3 className="dn-feature__title">{title}</h3>
    <p className="dn-feature__text">{children}</p>
  </article>
);

/** The row of feature cards (`dn-feature-row`): three on a desktop, one column on a phone. */
export const FeatureRow = ({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-feature-row", className)} {...rest} />
);

export default FeatureCard;
