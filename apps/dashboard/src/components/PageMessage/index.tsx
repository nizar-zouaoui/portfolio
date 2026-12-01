import { ReactNode } from "react";

import { EmptyState } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

/**
 * A page that has nothing to show (no practice, no access, not found): its
 * title as the page's h1 and the shared EmptyState with one sentence and at
 * most one action, in a card.
 */
const PageMessage = ({
  title,
  text,
  icon,
  action,
}: {
  title: string;
  text: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) => (
  <div className="content-reading space-y-6 py-6">
    <h1 className="page-title">{title}</h1>
    <div className="unified-card">
      <EmptyState
        icon={icon ?? <Icons.InformationCircle size="lg" />}
        action={action}
      >
        {text}
      </EmptyState>
    </div>
  </div>
);

export default PageMessage;
