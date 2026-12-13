import React from "react";

import { AppLink } from "../links";
import { cx } from "../../utils/classNames";

/** The "d" of the mark: inline SVG in the tile's on-colour. Never redraw it. */
export const BrandGlyph = () => (
  <svg
    className="dn-brand__glyph"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="10.5" cy="14" r="5" />
    <path d="M15.5 4.5V19" />
  </svg>
);

export type BrandSize = "default" | "sm" | "rail" | "lg";

export type BrandProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  /** The home page. */
  href?: string;
  /** default 32 (navbar, footer), sm 30 (sidebar, phone bars), rail 34 (mark only), lg 76. */
  size?: BrandSize;
  /** The tag after the word: "Dashboard" in the dashboard sidebar only. */
  tag?: React.ReactNode;
  /** The link's name. */
  label?: string;
};

/**
 * Dentini's mark and word as one link to the home page (`dn-brand`), named
 * "Dentini, home". The rail form shows the mark alone.
 */
const Brand = ({
  href = "/",
  size = "default",
  tag,
  label = "Dentini, home",
  className,
  ...rest
}: BrandProps) => (
  <AppLink
    href={href}
    className={cx("dn-brand", size !== "default" && `dn-brand--${size}`, className)}
    aria-label={label}
    {...rest}
  >
    <span className="dn-brand__mark" aria-hidden="true">
      <BrandGlyph />
    </span>
    {size !== "rail" && <span className="dn-brand__word">Dentini</span>}
    {tag !== undefined && size !== "rail" && <span className="dn-brand__tag">{tag}</span>}
  </AppLink>
);

export default Brand;
