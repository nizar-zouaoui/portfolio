import { Switch } from "@nizar-repo/ui";

/**
 * The "Show archived" switch of the Acts and Patients lists: off lists the
 * active items, on lists the archived ones (with a Restore action). Small
 * (`sm`) in a table's toolbar, md in the phone bar above the cards.
 */
const ShowArchivedSwitch = ({
  checked,
  onChange,
  size = "sm",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  size?: "sm" | "md";
}) => (
  <Switch label="Show archived" size={size} checked={checked} onCheckedChange={onChange} />
);

export default ShowArchivedSwitch;
