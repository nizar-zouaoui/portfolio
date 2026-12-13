import React, { useId } from "react";

import Brand from "../Brand";
import { AppLink, type LinkComponentProps } from "../links";
import { cx } from "../../utils/classNames";

export type FooterLinkItem = {
  label: React.ReactNode;
  href: string;
  /** The page you are on: `aria-current="page"`. */
  current?: boolean;
  className?: string;
};

export type FooterColumn = {
  title: React.ReactNode;
  links: readonly FooterLinkItem[];
};

/** The design's columns. Each app gives the hrefs it has. */
export const footerColumns = (hrefs: {
  findDentist: string;
  myAppointments: string;
  signUpDentist: string;
  dashboard: string;
  aboutUs: string;
  signIn: string;
}): FooterColumn[] => [
  {
    title: "For patients",
    links: [
      { label: "Find a dentist", href: hrefs.findDentist },
      { label: "My appointments", href: hrefs.myAppointments },
    ],
  },
  {
    title: "For dentists",
    links: [
      { label: "Sign up as a dentist", href: hrefs.signUpDentist },
      { label: "Go to the dashboard", href: hrefs.dashboard },
    ],
  },
  {
    title: "Dentini",
    links: [
      { label: "About us", href: hrefs.aboutUs },
      { label: "Sign in", href: hrefs.signIn },
    ],
  },
];

export const FOOTER_TAGLINE =
  "Dental clinic management: patients, treatments, appointments and payments in one place.";

/** A footer link (`dn-footer__link`); `current` marks the page you are on. */
export const FooterLink = ({
  current = false,
  className,
  ...rest
}: LinkComponentProps & { current?: boolean }) => (
  <AppLink
    className={cx("dn-footer__link", className)}
    aria-current={current ? "page" : undefined}
    {...rest}
  />
);

const Column = ({ column }: { column: FooterColumn }) => {
  const titleId = useId();
  return (
    <nav className="dn-footer__column" aria-labelledby={titleId}>
      <p className="dn-footer__title" id={titleId}>
        {column.title}
      </p>
      <ul className="dn-footer__list">
        {column.links.map((link, index) => (
          <li key={index}>
            <FooterLink href={link.href} current={link.current} className={link.className}>
              {link.label}
            </FooterLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export type FooterProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** The link columns: `footerColumns(...)` gives the design's three. */
  columns: readonly FooterColumn[];
  /** The brand's link. */
  homeHref?: string;
  tagline?: React.ReactNode;
  /** The bottom line ("© 2026 Dentini"); none when null. */
  bottom?: React.ReactNode;
  /** The phone form at any width (it is automatic under 600px). */
  phone?: boolean;
};

/**
 * The foot of every patient page (`dn-footer`): the brand and the tagline,
 * then link columns, each a `<nav>` named by its title.
 */
const Footer = ({
  columns,
  homeHref = "/",
  tagline = FOOTER_TAGLINE,
  bottom = `© ${new Date().getFullYear()} Dentini`,
  phone = false,
  className,
  ...rest
}: FooterProps) => (
  <footer className={cx("dn-footer", phone && "dn-footer--phone", className)} {...rest}>
    <div className="dn-footer__inner">
      <div className="dn-footer__top">
        <div className="dn-footer__about">
          <Brand href={homeHref} />
          <p className="dn-footer__tagline">{tagline}</p>
        </div>
        {columns.map((column, index) => (
          <Column key={index} column={column} />
        ))}
      </div>
      {bottom !== null && bottom !== undefined && <p className="dn-footer__bottom">{bottom}</p>}
    </div>
  </footer>
);

export default Footer;
