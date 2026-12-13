"use client";

import type { LinkComponent } from "@nizar-repo/ui";

import Link from "next/link";

/**
 * Paths served by another app behind the same gateway (the dashboard): a
 * plain link, a full page load. Next's Link would look for a route of this
 * app there.
 */
const OTHER_APPS = ["/dashboard"];

const leavesThisApp = (href: string) =>
  !href.startsWith("/") ||
  href.startsWith("//") ||
  OTHER_APPS.some((path) => href === path || href.startsWith(`${path}/`) || href.startsWith(`${path}?`));

/** The link every shared component of the shell renders (LinkProvider). */
const NextLink: LinkComponent = ({ href, children, ...rest }) =>
  leavesThisApp(href) ? (
    <a href={href} {...rest}>
      {children}
    </a>
  ) : (
    <Link href={href} {...rest}>
      {children}
    </Link>
  );

export default NextLink;
