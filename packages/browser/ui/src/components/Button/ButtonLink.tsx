import React from "react";

import { ButtonSize, ButtonVariant, buttonClasses } from ".";

type ButtonLinkOwnProps<C extends React.ElementType> = {
  /** The link component: the app's router link (react-router or Next), `a` by default. */
  as?: C;
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export type ButtonLinkProps<C extends React.ElementType> =
  ButtonLinkOwnProps<C> &
    Omit<React.ComponentPropsWithoutRef<C>, keyof ButtonLinkOwnProps<C>>;

/**
 * A link that looks like a button (one element, one tab stop: never a
 * <button> inside an <a>). Pass the app's router link as `as`.
 */
const ButtonLink = <C extends React.ElementType = "a">({
  as,
  variant = "primary",
  size = "md",
  leftIcon,
  rightIcon,
  className = "",
  children,
  ...rest
}: ButtonLinkProps<C>) => {
  const Component: React.ElementType = as ?? "a";
  return (
    <Component
      className={buttonClasses({ variant, size, className })}
      {...rest}
    >
      {leftIcon && (
        <span className="flex shrink-0 items-center" aria-hidden="true">
          {leftIcon}
        </span>
      )}
      <span className="flex items-center gap-2">{children}</span>
      {rightIcon && (
        <span className="flex shrink-0 items-center" aria-hidden="true">
          {rightIcon}
        </span>
      )}
    </Component>
  );
};

export default ButtonLink;
