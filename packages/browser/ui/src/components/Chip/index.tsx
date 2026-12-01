import { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  /** A chip that can be picked (a time): `aria-pressed` and the filled look. */
  selected?: boolean;
};

/**
 * A small rounded choice (a free time, a suggested speciality): the shared
 * `chip` look, filled when `selected`. A choice that can be picked reports
 * its state through `aria-pressed`.
 */
const Chip = ({
  children,
  selected,
  className = "",
  type = "button",
  ...rest
}: Props) => (
  <button
    type={type}
    aria-pressed={selected}
    className={`chip ${selected ? "chip-selected" : ""} ${className}`.trim()}
    {...rest}
  >
    {children}
  </button>
);

export default Chip;
