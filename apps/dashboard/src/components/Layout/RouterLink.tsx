import { Link } from "react-router";

import type { LinkComponentProps } from "@nizar-repo/ui";

/** An address that leaves the dashboard's router: "https://...", "mailto:", "tel:". */
const leavesTheApp = (href: string) => /^[a-z][a-z0-9+.-]*:/i.test(href);

/**
 * The dashboard's link for the shared components (`LinkProvider`): React
 * Router's `Link` (so "/patients" is under the /dashboard basename), and a
 * plain anchor for an address outside the dashboard, such as the patient
 * site's landing page.
 */
const RouterLink = ({ href, children, ...rest }: LinkComponentProps) =>
  leavesTheApp(href) ? (
    <a href={href} {...rest}>
      {children}
    </a>
  ) : (
    <Link to={href} {...rest}>
      {children}
    </Link>
  );

export default RouterLink;
