import React, { ButtonHTMLAttributes, ReactNode } from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export type IconButtonVariant = "quiet" | "outline" | "primary" | "destructive-quiet";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & {
  /** The accessible name, also shown as the tooltip (`title`). */
  label: string;
  /** The icon of the set; or pass an icon element as children. */
  icon?: IconName;
  children?: ReactNode;
  /** quiet (default), outline, primary or destructive quiet. */
  variant?: IconButtonVariant;
  /** sm 32, md 40 (default), lg 44 (every icon button on a phone). */
  size?: "sm" | "md" | "lg";
};

/**
 * A square button that shows only an icon (`dn-icon-button`): a dialog's
 * Close, a tag's Remove, the phone menu button. Its name is `label`, given
 * as `aria-label` and `title`.
 */
const IconButton = React.forwardRef<HTMLButtonElement, Props>(
  ({ label, icon, children, variant = "quiet", size = "md", className, type = "button", ...rest }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "dn-icon-button",
        `dn-icon-button--${variant}`,
        size !== "md" && `dn-icon-button--${size}`,
        className,
      )}
      {...rest}
    >
      {icon ? <Icon name={icon} /> : children}
    </button>
  ),
);
IconButton.displayName = "IconButton";

export default IconButton;
