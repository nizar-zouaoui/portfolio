import React from "react";

import Icon, { type IconSize } from "../Icon";
import { cx } from "../../utils/classNames";

/** The turning spinner icon in teal (`dn-spinner`), 16 to 24px. Decorative. */
export const Spinner = ({ size, className }: { size?: IconSize; className?: string }) => (
  <Icon name="spinner" spin size={size} className={cx("dn-spinner", className)} />
);

/**
 * A small loading line where the content will appear (`dn-loader-inline`):
 * "Loading your appointments...". It is a status (`role="status"`).
 */
export const LoaderInline = ({
  children,
  className,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cx("dn-loader-inline", className)} role="status" {...rest}>
    <Spinner />
    <span>{children}</span>
  </div>
);

/**
 * The loader of a whole page, inside the shell (`dn-loader`): the brand mark
 * in a turning ring and the word "Loading" (a status, not a heading). The
 * shell around it stays.
 */
const Loader = ({
  label = "Loading",
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  /** The status word: "Loading" by default. */
  label?: React.ReactNode;
}) => (
  <div className={cx("dn-loader", className)} role="status" {...rest}>
    <span className="dn-loader__ring">
      <span className="dn-loader__mark" aria-hidden="true">
        <svg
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
      </span>
    </span>
    <span>{label}</span>
  </div>
);

/** A placeholder block (`dn-skeleton`): a bar, a text line or an avatar disc. Decorative. */
export const Skeleton = ({
  variant,
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> & {
  variant?: "text" | "avatar";
}) => <span className={cx("dn-skeleton", variant && `dn-skeleton--${variant}`, className)} {...rest}></span>;

/**
 * A table row of placeholders (`dn-skeleton-row`): an avatar, two cells and
 * a short one. `widths` sets the two cells' widths (utility classes).
 */
export const SkeletonRow = ({
  widths = [],
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  widths?: [string?, string?];
}) => (
  <div className={cx("dn-skeleton-row", className)} {...rest}>
    <Skeleton variant="avatar" />
    <Skeleton className={widths[0]} />
    <Skeleton className={widths[1]} />
    <Skeleton />
  </div>
);

export default Loader;
