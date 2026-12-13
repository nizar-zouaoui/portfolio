import React from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export interface IPageHeader extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** The page's one `h1`: the menu entry's name ("Patients"), or the action of a form ("Add patient"). */
  title: React.ReactNode;
  /** The line under the title: a count ("11 patients") or a name ("Leila Trabelsi"). */
  count?: React.ReactNode;
  /** @deprecated Use `count` (the line under the title). */
  description?: React.ReactNode;
  /** The section's icon, in the 48px soft tile: a name of the set, or an icon element (the dashboard's `SectionIcon`). */
  icon?: IconName | React.ReactElement;
  /** At most two Buttons or ButtonLinks: secondary first, the primary one last (first on a phone). */
  actions?: React.ReactNode;
  /** The phone layout at any width (`dn-page-header--phone`); below 600px it applies by itself. */
  phone?: boolean;
}

/**
 * The top of every dashboard page (`dn-page-header`): the section's icon
 * tile, the page's only `h1`, a count or a name under it, and the page's
 * actions on the right.
 */
const PageHeader: React.FC<IPageHeader> = ({
  title,
  count,
  description,
  icon,
  actions,
  phone = false,
  className,
  ...rest
}) => {
  const line = count ?? description;
  return (
    <header className={cx("dn-page-header", phone && "dn-page-header--phone", className)} {...rest}>
      {icon && (
        <span className="dn-page-header__icon" aria-hidden="true">
          {typeof icon === "string" ? <Icon name={icon} size="2xl" /> : icon}
        </span>
      )}
      <div className="dn-page-header__main">
        <h1 className="dn-page-header__title">{title}</h1>
        {line !== undefined && line !== null && line !== "" && <p className="dn-page-header__count">{line}</p>}
      </div>
      {actions && <div className="dn-page-header__actions">{actions}</div>}
    </header>
  );
};

export default PageHeader;
