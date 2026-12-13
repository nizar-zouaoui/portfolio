import React, { ButtonHTMLAttributes, ReactNode } from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

/** The design's six variants. */
export type ButtonDesignVariant =
  | "primary"
  | "secondary"
  | "quiet"
  | "destructive"
  | "destructive-outline"
  | "destructive-quiet";

/**
 * A button's variant: one of the design's six, or an old name kept for the
 * pages that still pass it (see VARIANTS).
 */
export type ButtonVariant =
  | ButtonDesignVariant
  /** @deprecated Use "primary" (the design has one main colour). */
  | "success"
  /** @deprecated Use "primary". */
  | "warning"
  /** @deprecated Use "destructive". */
  | "error"
  /** @deprecated Use "destructive-outline". */
  | "error-outline"
  /** @deprecated Use "secondary" (the outline button). */
  | "outline"
  /** @deprecated Use "quiet". */
  | "ghost"
  /** @deprecated Use the `disabled` prop. */
  | "disabled";

/** sm 32, md 40 (default), lg 48. `xl` is an old name for lg. */
export type ButtonSize = "sm" | "md" | "lg" | /** @deprecated Use "lg". */ "xl";

/** Old variant names on the design's variants. */
export const VARIANTS: Record<ButtonVariant, ButtonDesignVariant> = {
  primary: "primary",
  secondary: "secondary",
  quiet: "quiet",
  destructive: "destructive",
  "destructive-outline": "destructive-outline",
  "destructive-quiet": "destructive-quiet",
  success: "primary",
  warning: "primary",
  error: "destructive",
  "error-outline": "destructive-outline",
  outline: "secondary",
  ghost: "quiet",
  disabled: "primary",
};

/** The classes of a button, also for a link or another element that looks like one (see ButtonLink). */
export const buttonClasses = ({
  variant = "primary",
  size = "md",
  full = false,
  loading = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  loading?: boolean;
  className?: string;
} = {}) =>
  cx(
    "dn-button",
    `dn-button--${VARIANTS[variant]}`,
    size === "sm" && "dn-button--sm",
    (size === "lg" || size === "xl") && "dn-button--lg",
    full && "dn-button--full",
    loading && "is-loading",
    className,
  );

/** A left icon: the name of an icon of the set, or an icon element. */
export type ButtonIcon = IconName | React.ReactElement;

const leadIcon = (icon: ButtonIcon | undefined, leftIcon: ReactNode) =>
  icon === undefined ? leftIcon : typeof icon === "string" ? <Icon name={icon} /> : icon;

/**
 * The inside of a button or button link: the words alone, or the icon (the
 * spinner while loading) followed by the words in `dn-button__label`.
 */
export const buttonContent = ({
  icon,
  leftIcon,
  rightIcon,
  loading,
  children,
}: {
  icon?: ButtonIcon;
  /** @deprecated Use `icon`. */
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  loading?: boolean;
  children?: ReactNode;
}) => {
  const lead = loading ? <Icon name="spinner" spin /> : leadIcon(icon, leftIcon);
  const hasLabel = children !== undefined && children !== null && children !== false && children !== "";
  if (!lead && !rightIcon) return children;
  return (
    <>
      {lead}
      {hasLabel && <span className="dn-button__label">{children}</span>}
      {!loading && rightIcon}
    </>
  );
};

export interface IButton extends ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretches the button to its container (phone forms, the booking card). */
  full?: boolean;
  /**
   * Working: the spinner takes the icon's place, `aria-busy`, clicks (and
   * the form submit) are ignored. The button stays focusable.
   */
  loading?: boolean;
  /** The words while loading, the "...ing" form ("Saving..."). Default: the words. */
  loadingLabel?: ReactNode;
  /** The left icon, repeating the word's meaning. */
  icon?: ButtonIcon;
  /** @deprecated Use `icon`. */
  leftIcon?: ReactNode;
  /** Only the chevron of a menu trigger. */
  rightIcon?: ReactNode;
}

/**
 * A button of the design system (`dn-button`): primary, secondary, quiet,
 * destructive, destructive outline or destructive quiet; sm, md or lg.
 */
const Button = React.forwardRef<HTMLButtonElement, IButton>(
  (
    {
      children,
      className,
      variant = "primary",
      size = "md",
      full,
      disabled,
      loading = false,
      loadingLabel,
      icon,
      leftIcon,
      rightIcon,
      onClick,
      ...rest
    },
    ref,
  ) => (
    <button
      ref={ref}
      className={buttonClasses({ variant, size, full, loading, className })}
      disabled={disabled || variant === "disabled" || undefined}
      aria-busy={loading || undefined}
      onClick={(event) => {
        if (loading) {
          // Working: no second action and no second submit.
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...rest}
    >
      {buttonContent({
        icon,
        leftIcon,
        rightIcon,
        loading,
        children: loading && loadingLabel !== undefined ? loadingLabel : children,
      })}
    </button>
  ),
);
Button.displayName = "Button";

export default Button;
