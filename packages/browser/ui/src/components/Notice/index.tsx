import React from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export type NoticeTone = "info" | "success" | "warning" | "error";

const ICONS: Record<NoticeTone, IconName> = {
  info: "info",
  success: "check-circle",
  warning: "alert",
  error: "x-circle",
};

export interface INotice {
  tone?: NoticeTone;
  /** The bold first line ("Please confirm your email address."). */
  title?: React.ReactNode;
  /** The body text, in the muted colour. */
  children?: React.ReactNode;
  /** Buttons (sm) under the text, or at the right of a bar. */
  actions?: React.ReactNode;
  /** "box" (default): a tinted box in the page; "bar": full width under the navbar. */
  variant?: "box" | "bar";
  /** The element: a `div`, or a `section` named by `aria-label`. */
  as?: "div" | "section";
  /**
   * Announced: "alert" for errors and warnings, "status" for the others.
   * Leave it out for a notice that is on the page from the start.
   */
  role?: "status" | "alert";
  "aria-label"?: string;
  id?: string;
  className?: string;
  /** The tone icon; `false` leaves it out. Default: the tone's icon. */
  icon?: IconName | false;
  /** @deprecated Use `icon={false}`. */
  noIcon?: boolean;
  /** @deprecated The title is always on its own line now; this does nothing. */
  stacked?: boolean;
}

/** Text is a paragraph; anything else (a list, several paragraphs) sits in a div with the same class. */
const isPhrasing = (node: React.ReactNode) => typeof node === "string" || typeof node === "number";

/**
 * A message in the page (`dn-notice`): information, success, a warning or an
 * error, as a tinted box with the tone's icon, a title, the text and actions;
 * or as the full-width bar under the navbar.
 */
const Notice: React.FC<INotice> = ({
  tone = "info",
  title,
  children,
  actions,
  variant = "box",
  as: Tag = "div",
  role,
  className,
  icon,
  noIcon = false,
  stacked,
  ...rest
}) => {
  void stacked;
  const iconName = noIcon || icon === false ? null : (icon ?? ICONS[tone]);
  const iconPart = iconName ? (
    <span className="dn-notice__icon">
      <Icon name={iconName} size="lg" />
    </span>
  ) : null;
  const hasText = children !== undefined && children !== null && children !== false && children !== "";
  const text = hasText ? (
    isPhrasing(children) ? (
      <p className="dn-notice__text">{children}</p>
    ) : (
      <div className="dn-notice__text">{children}</div>
    )
  ) : null;
  const actionsPart = actions ? <div className="dn-notice__actions">{actions}</div> : null;
  const body = (
    <div className="dn-notice__body">
      {title && <p className="dn-notice__title">{title}</p>}
      {text}
      {variant === "box" && actionsPart}
    </div>
  );

  return (
    <Tag
      className={cx("dn-notice", `dn-notice--${tone}`, variant === "bar" && "dn-notice--bar", className)}
      role={role}
      {...rest}
    >
      {variant === "bar" ? (
        <div className="dn-notice__inner">
          {iconPart}
          {body}
          {actionsPart}
        </div>
      ) : (
        <>
          {iconPart}
          {body}
        </>
      )}
    </Tag>
  );
};

export default Notice;
