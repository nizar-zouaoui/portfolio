import React from "react";

import {
  buttonClasses,
  buttonContent,
  type ButtonIcon,
  ButtonSize,
  ButtonVariant,
} from ".";

type ButtonLinkOwnProps<C extends React.ElementType> = {
  /** The link component: the app's router link (react-router or Next), `a` by default. */
  as?: C;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretches the link to its container. */
  full?: boolean;
  /** The left icon: a name of the set or an icon element. */
  icon?: ButtonIcon;
  /** @deprecated Use `icon`. */
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** A link that cannot be followed now: `aria-disabled="true"` and no `href`. */
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
};

export type ButtonLinkProps<C extends React.ElementType> =
  ButtonLinkOwnProps<C> &
    Omit<React.ComponentPropsWithoutRef<C>, keyof ButtonLinkOwnProps<C>>;

/**
 * A link that looks like a button (`<a class="dn-button ...">`: one
 * element, one tab stop, never a <button> inside an <a>). Use it when the
 * action opens another page. Pass the app's router link as `as`.
 */
const ButtonLink = <C extends React.ElementType = "a">({
  as,
  variant = "primary",
  size = "md",
  full,
  icon,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  ...rest
}: ButtonLinkProps<C>) => {
  // A disabled link is a plain <a> without a destination (a router link needs one).
  const Component: React.ElementType = disabled ? "a" : (as ?? "a");
  const linkProps = disabled
    ? { ...rest, href: undefined, to: undefined, "aria-disabled": true }
    : rest;
  return (
    <Component
      className={buttonClasses({ variant, size, full, className })}
      {...linkProps}
    >
      {buttonContent({ icon, leftIcon, rightIcon, children })}
    </Component>
  );
};

export default ButtonLink;
