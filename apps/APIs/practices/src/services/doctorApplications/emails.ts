/**
 * The emails a doctor application's decision sends (email step 5): the
 * approval (the dashboard is available) and the refusal (details on the
 * application page). Both go to the applicant's account, with no data: no
 * text an administrator typed (the reason, a note) is ever put in an email.
 *
 * Queued in the background after the write that makes the decision true:
 * the decision never waits for the notifications API and never fails
 * because of it. The idempotency key is the application's id with its new
 * status, so the same decision maps to one key however often it is made.
 */
import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";

import logger from "helpers/logger";

export const DECISION_EMAIL = {
  approved: "doctor-application-approved",
  refused: "doctor-application-refused",
} as const;

export type Decision = keyof typeof DECISION_EMAIL;

/** One decision, one key: `doctor-application:<application id>:<new status>`. */
export const decisionEmailKey = (applicationId: string, status: "approved" | "rejected") =>
  `doctor-application:${applicationId}:${status}`;

/**
 * Starts queueing the decision's email and returns at once with a promise
 * that never rejects (a test can wait for it; the service never does). A
 * failure is logged with the template, the application and the status only,
 * never the applicant's address or anything the application holds.
 */
export const queueDecisionEmail = (
  application: { _id: { toString(): string }; userId: string },
  decision: Decision
): Promise<void> => {
  const applicationId = application._id.toString();
  const template = DECISION_EMAIL[decision];
  const key = decisionEmailKey(applicationId, decision === "approved" ? "approved" : "rejected");
  return (async () => {
    try {
      await queueEmail("practices", {
        template,
        to: { userId: application.userId },
        data: {},
        idempotencyKey: key,
      });
    } catch (error) {
      const status = error instanceof QueueEmailError ? (error.status ?? "no answer") : "error";
      logger.error(`The email ${template} for application ${applicationId} could not be queued (${status})`);
    }
  })();
};
