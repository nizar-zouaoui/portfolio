import { ReactNode } from "react";

import Icons from "../Icons";

export type EmptyStateProps = {
  /** One sentence: what is missing and, if useful, what to do. */
  children: ReactNode;
  /** An outline icon of the shared set (default: an empty tray). */
  icon?: ReactNode;
  /** One button or link that fills the list (Add patient, Find a dentist). */
  action?: ReactNode;
  /** Less padding, for a box inside a card or a dialog. */
  compact?: boolean;
  className?: string;
};

/**
 * What a list, a table, a search or a calendar shows when it has nothing: an
 * icon, one sentence and at most one action, centred. The same in both apps.
 */
const EmptyState = ({
  children,
  icon,
  action,
  compact = false,
  className = "",
}: EmptyStateProps) => (
  <div
    className={`empty-state ${compact ? "empty-state-compact" : ""} ${className}`.trim()}
  >
    <span className="empty-state-icon" aria-hidden="true">
      {icon ?? <Icons.Inbox size="lg" />}
    </span>
    <p className="empty-state-text">{children}</p>
    {action && <div className="empty-state-action">{action}</div>}
  </div>
);

export default EmptyState;
