import React from "react";

import Icons from "../Icons";

export type NoticeTone = "info" | "success" | "warning" | "error";

export interface INotice {
  tone?: NoticeTone;
  /** A bold first words ("Please confirm your email address."). */
  title?: React.ReactNode;
  children?: React.ReactNode;
  /** Buttons under the text. */
  actions?: React.ReactNode;
  /** "bar": full width under the navbar; "box" (default): a rounded box in the page. */
  variant?: "box" | "bar";
  /** The landmark or live-region semantics: `section` with a name, or a role. */
  as?: "div" | "section";
  role?: "status" | "alert";
  "aria-label"?: string;
  className?: string;
  /** Hide the tone icon. */
  noIcon?: boolean;
  /** The title on its own line, above the text (otherwise it starts the text). */
  stacked?: boolean;
}

const ICONS: Record<NoticeTone, React.FC<{ className?: string }>> = {
  info: Icons.InformationCircle,
  success: Icons.CheckCircle,
  warning: Icons.ExclamationTriangle,
  error: Icons.XCircle,
};

/**
 * A message in the page: information, success, a warning or an error. The
 * text wraps anywhere (a long address never widens the page) and the dark
 * palette is a solid surface with a coloured edge, readable on both themes.
 */
const Notice: React.FC<INotice> = ({
  tone = "info",
  title,
  children,
  actions,
  variant = "box",
  as = "div",
  role,
  className = "",
  noIcon = false,
  stacked = false,
  ...rest
}) => {
  const Icon = ICONS[tone];
  const Tag = as;
  return (
    <Tag
      role={role}
      aria-label={rest["aria-label"]}
      className={`notice notice-${tone} ${variant === "bar" ? "notice-bar" : ""} ${className}`
        .replace(/\s+/g, " ")
        .trim()}
    >
      <div
        className={
          variant === "bar" ? "mx-auto flex max-w-7xl gap-3" : "flex gap-3"
        }
      >
        {!noIcon && (
          <span aria-hidden="true" className="notice-icon mt-0.5 shrink-0">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          {(title || children) && (
            <div className="text-sm wrap-anywhere">
              {title && (
                <strong className={`font-semibold ${stacked ? "block" : ""}`}>
                  {title}
                </strong>
              )}
              {title && children && !stacked ? " " : null}
              {children}
            </div>
          )}
          {actions && (
            <div className="flex flex-wrap items-center gap-3">{actions}</div>
          )}
        </div>
      </div>
    </Tag>
  );
};

export default Notice;
