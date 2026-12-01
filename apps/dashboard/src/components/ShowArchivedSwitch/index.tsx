import { SwitchField } from "@nizar-repo/ui";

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
  <SwitchField
    label="Show archived"
    checked={checked}
    onChange={(event) => onChange(event.target.checked)}
  />
);

export default ShowArchivedSwitch;
