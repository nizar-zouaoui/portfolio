import React from "react";

import Footer, { type FooterProps } from "../Footer";
import Loader from "../Loader";
import NavBar, { type NavBarProps } from "../NavBar";
import { cx } from "../../utils/classNames";

export type PatientShellWidth = "default" | "form" | "reading";

/**
 * One page column (`dn-patient-shell__page`): default (1200), form (576,
 * centred) or reading (768, centred). PatientShell renders it, except with
 * `width="bleed"`, where each page renders its own (or full-bleed bands).
 */
export const PatientShellPage = ({
  width = "default",
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { width?: PatientShellWidth }) => (
  <div
    className={cx("dn-patient-shell__page", width !== "default" && `dn-patient-shell__page--${width}`, className)}
    {...rest}
  >
    {children}
  </div>
);

export type PatientShellProps = Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  /** desktop, phone, or responsive (default: by the window's width). */
  form?: "desktop" | "phone" | "responsive";
  /** The bar; none in a bare frame. */
  navBar?: Omit<NavBarProps, "form" | "notice">;
  /** The warning bar under the bar (a Notice, bar form, `role="alert"`). */
  notice?: React.ReactNode;
  /** The footer; none in a bare frame. */
  footer?: Omit<FooterProps, "phone">;
  /**
   * The page's width: default (1200), form (576, centred) or reading (768,
   * centred); bleed: no page column, `<main>` holds the page as it is
   * (full-bleed bands, or a PatientShellPage the page renders itself).
   */
  width?: PatientShellWidth | "bleed";
  /** The page is loading: the Loader takes the page's place, the bar and footer stay. */
  loading?: boolean;
  /** The loader's word ("Loading"). */
  loadingLabel?: React.ReactNode;
  /** The page. */
  children?: React.ReactNode;
};

/**
 * The frame of every patient page (`dn-patient-shell`): the NavBar, the
 * optional warning bar, `<main>` with the page at its width, the Footer.
 * Pages fill the main slot only.
 */
const PatientShell = ({
  form = "responsive",
  navBar,
  notice,
  footer,
  width = "default",
  loading = false,
  loadingLabel,
  children,
  className,
  ...rest
}: PatientShellProps) => {
  const page = loading ? <Loader label={loadingLabel} /> : children;
  return (
    <div className={cx("dn-patient-shell", form === "phone" && "dn-patient-shell--phone", className)} {...rest}>
      {navBar && <NavBar {...navBar} form={form} />}
      {notice}
      <main className="dn-patient-shell__main">
        {width === "bleed" ? page : <PatientShellPage width={width}>{page}</PatientShellPage>}
      </main>
      {footer && <Footer {...footer} phone={form === "phone"} />}
    </div>
  );
};

export default PatientShell;
