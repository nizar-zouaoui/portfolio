import { cx } from "../../utils/classNames";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
  /** A class for this segment (a static state such as `is-hover` in previews). */
  className?: string;
};

/**
 * Two or three exclusive choices side by side (`dn-segmented`, the
 * calendar's Day / Week): a group named by `label`, one button per option,
 * the chosen one pressed, raised and bold.
 */
const SegmentedControl = <T extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
  full = false,
  disabled = false,
  className,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** sm 36 / 28, md 40 / 32 (default), lg 52 / 44 (phones). */
  size?: "sm" | "md" | "lg";
  /** Fills its row, each segment an equal share. */
  full?: boolean;
  disabled?: boolean;
  className?: string;
}) => (
  <div
    role="group"
    aria-label={label}
    className={cx(
      "dn-segmented",
      size !== "md" && `dn-segmented--${size}`,
      full && "dn-segmented--full",
      className,
    )}
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={value === option.value}
        disabled={disabled || option.disabled || undefined}
        onClick={() => onChange(option.value)}
        className={cx("dn-segmented__option", option.className)}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default SegmentedControl;
