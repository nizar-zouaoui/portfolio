import React, { ReactNode } from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export type EmptyStateProps = Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  /** One sentence, with its full stop: what is missing ("No patients yet."). */
  children: ReactNode;
  /**
   * The icon in the soft disc: a name of the set (sized for the form, 24px
   * page, 22px compact) or an icon element. Default: `clipboard-list`.
   */
  icon?: IconName | React.ReactElement;
  /** At most one Button or ButtonLink (primary; sm in the compact form) that starts the first step. */
  action?: ReactNode;
  /** The smaller form, inside a table or a card (`dn-empty--compact`). */
  compact?: boolean;
  /**
   * Announces the sentence (`role="status"`): for search results that empty
   * out while the user types. Not for a state that is there from the start.
   */
  live?: boolean;
};

/**
 * What a list, a table, a search or a page shows when it has nothing
 * (`dn-empty`): an icon in a soft disc, one sentence and at most one action,
 * centred. The same in both apps.
 */
const EmptyState = ({ children, icon, action, compact = false, live = false, className, ...rest }: EmptyStateProps) => {
  const drawn =
    icon === undefined || typeof icon === "string" ? (
      <Icon name={icon ?? "clipboard-list"} size={compact ? "xl" : "2xl"} />
    ) : (
      icon
    );
  return (
    <div className={cx("dn-empty", compact && "dn-empty--compact", className)} role={live ? "status" : undefined} {...rest}>
      <span className="dn-empty__icon" aria-hidden="true">
        {drawn}
      </span>
      <p className="dn-empty__text">{children}</p>
      {action}
    </div>
  );
};

export default EmptyState;
