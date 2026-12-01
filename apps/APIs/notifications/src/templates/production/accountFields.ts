/**
 * What the account notices share (email step 5): the pages they point to
 * (signed-in pages of the client and the dashboard; no token in any of them).
 */
import type { RenderContext } from "../registry";

/** The dashboard (the dashboard app is served under /dashboard). */
export const DASHBOARD_PATH = "/dashboard";
/** The applicant's own application page in the client. */
export const APPLICATION_PATH = "/application";
/** The patient's appointments page; "Remove my connection to this practice" lives on it. */
export const APPOINTMENTS_PATH = "/appointments";

export const dashboardLink = ({ link }: RenderContext) => link(DASHBOARD_PATH);
export const applicationLink = ({ link }: RenderContext) => link(APPLICATION_PATH);
export const appointmentsLink = ({ link }: RenderContext) => link(APPOINTMENTS_PATH);

/** The label of the client's unlink action, quoted by the account-linked email. */
export const REMOVE_CONNECTION_LABEL = "Remove my connection to this practice";
