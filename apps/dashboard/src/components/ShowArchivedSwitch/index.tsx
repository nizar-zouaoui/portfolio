/**
 * The "Show archived" switch of the Acts and Patients lists: off lists the
 * active items, on lists the archived ones (with a Restore action).
 */
const ShowArchivedSwitch = ({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
    <input
      type="checkbox"
      role="switch"
      aria-checked={checked}
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="h-4 w-4 accent-primary-600"
    />
    Show archived
  </label>
);

export default ShowArchivedSwitch;
