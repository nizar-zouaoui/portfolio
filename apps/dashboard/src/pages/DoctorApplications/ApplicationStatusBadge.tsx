import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import { APPLICATION_STATUS_TONES, Badge } from "@nizar-repo/ui";

import { displayStatus, displayStatusLabel } from "./applicationStatus";

/** The shared badge with the application's status; an approval whose role was not granted is a warning. */
export const ApplicationStatusBadge = (application: {
  status: DOCTOR_APPLICATION_STATUS;
  roleGranted?: boolean;
  className?: string;
}) => {
  const status = displayStatus(application);
  return (
    <Badge
      className={application.className}
      tone={
        status === "ROLE_NOT_GRANTED"
          ? "warning"
          : (APPLICATION_STATUS_TONES[status] ?? "neutral")
      }
    >
      {displayStatusLabel(application)}
    </Badge>
  );
};
