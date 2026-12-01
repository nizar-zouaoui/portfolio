type Option<T extends string> = { value: T; label: string };

/**
 * Two or three exclusive choices side by side (the calendar's Day / Week): a
 * group named by `label`, one button per option, the chosen one pressed and
 * filled.
 */
const SegmentedControl = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <div role="group" aria-label={label} className="segmented">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={value === option.value}
        onClick={() => onChange(option.value)}
        className="segmented-option"
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default SegmentedControl;
