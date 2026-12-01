import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import { Badge, BadgeTone } from "@nizar-repo/ui";

import {
  DisplayStatus,
  displayStatus,
  displayStatusLabel,
} from "./applicationStatus";

const TONES: Record<DisplayStatus, BadgeTone> = {
  PENDING: "amber",
  APPROVED: "green",
  ROLE_NOT_GRANTED: "amber",
  REJECTED: "red",
};

/** The shared badge with the application's status. */
export const ApplicationStatusBadge = (application: {
  status: DOCTOR_APPLICATION_STATUS;
  roleGranted?: boolean;
}) => (
  <Badge tone={TONES[displayStatus(application)] ?? "grey"}>
    {displayStatusLabel(application)}
  </Badge>
);
