import { ButtonHTMLAttributes, ReactNode } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & {
  /** The accessible name (the button shows only an icon). */
  label: string;
  children: ReactNode;
};

/**
 * A small square button that shows only an icon (a dialog's Close, a tag's
 * remove): the shared `icon-button` look, its name given by `label`.
 */
const IconButton = ({
  label,
  children,
  className = "",
  type = "button",
  ...rest
}: Props) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={`icon-button ${className}`.trim()}
    {...rest}
  >
    {children}
  </button>
);

export default IconButton;
