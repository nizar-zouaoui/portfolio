"use client";

import React, { createContext, useContext } from "react";

/**
 * What the shared components give the link they render: a destination and
 * the usual anchor attributes (class, `aria-current`, `aria-label`, the click
 * that closes a menu).
 */
export type LinkComponentProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
};

/**
 * The link of an app: Next's `Link` (it takes `href`) or a small wrapper on
 * React Router's (`({ href, ...rest }) => <Link to={href} {...rest} />`).
 */
export type LinkComponent = React.ComponentType<LinkComponentProps>;

/** The plain anchor, used when no app link is given (tests, galleries, static pages). */
const PlainLink: LinkComponent = ({ href, children, ...rest }) => (
  <a href={href} {...rest}>
    {children}
  </a>
);

const LinkContext = createContext<LinkComponent>(PlainLink);

/**
 * Gives every shared component under it the app's link component, so the
 * brand, the bars, the menus, the sidebar and the cards navigate with the
 * app's router. Set it once around the app:
 *
 *   <LinkProvider component={NextLink}>...</LinkProvider>
 *   <LinkProvider component={RouterLink}>...</LinkProvider>
 */
export const LinkProvider = ({
  component,
  children,
}: {
  component: LinkComponent;
  children?: React.ReactNode;
}) => <LinkContext.Provider value={component}>{children}</LinkContext.Provider>;

/** The link component in use: the app's, or a plain `<a>`. */
export const useLinkComponent = () => useContext(LinkContext);

/** A link through the app's link component. */
export const AppLink = (props: LinkComponentProps) => {
  const Link = useLinkComponent();
  return <Link {...props} />;
};
