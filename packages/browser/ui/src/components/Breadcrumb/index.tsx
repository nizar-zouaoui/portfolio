import React from "react";

import Icon from "../Icon";
import { AppLink } from "../links";
import { cx } from "../../utils/classNames";

export type BreadcrumbItem = {
  /** The words: "Clinic", "Patients", "Leila Trabelsi". */
  label: React.ReactNode;
  /** A parent with a page of its own is a link; a group without one ("Clinic") has none. */
  href?: string;
  /** A static state for previews on a link (`is-hover`, `is-focus`). */
  className?: string;
};

export type BreadcrumbProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** From the top level down; the last one is the current page. */
  items: readonly BreadcrumbItem[];
  /** The nav's name. */
  label?: string;
};

/**
 * Where you are in the dashboard (`dn-breadcrumb`): "Clinic > Patients".
 * Parents are quiet (links, or plain text for a group), a chevron separates
 * them, and the last item is the current page with `aria-current="page"`.
 */
const Breadcrumb = ({ items, label = "Breadcrumb", className, ...rest }: BreadcrumbProps) => (
  <nav className={cx("dn-breadcrumb", className)} aria-label={label} {...rest}>
    <ol className="dn-breadcrumb__list">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <li className="dn-breadcrumb__item" key={index}>
            {last ? (
              <span className="dn-breadcrumb__current" aria-current="page">
                {item.label}
              </span>
            ) : item.href !== undefined ? (
              <AppLink href={item.href} className={cx("dn-breadcrumb__link", item.className)}>
                {item.label}
              </AppLink>
            ) : (
              <span className={cx("dn-breadcrumb__text", item.className)}>{item.label}</span>
            )}
            {!last && (
              <span className="dn-breadcrumb__sep" aria-hidden="true">
                <Icon name="chevron-right" />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

export default Breadcrumb;
