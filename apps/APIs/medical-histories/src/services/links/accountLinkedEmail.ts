/**
 * The email a link sends (email step 5): to the account a practice linked to
 * a patient record, saying which practice did it, what it means and where to
 * remove it. Nothing from the record goes in: no name, birth date or phone
 * number; the only data is the practice's name, read from the practices API
 * (left out when that fails, as in the booking emails).
 *
 * Started after the write that made the link true and never awaited by the
 * link: the lookup (up to a few seconds) and the queueing both run in the
 * background, and a failure of either is logged and goes no further. The
 * idempotency key is built from the link itself (the history, the account
 * and the moment of the link), so the same link is one key and a link made
 * again after an unlink is a new one.
 */
import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";
import { fetchEmailNames } from "services/practicesApi";

import logger from "helpers/logger";

export const ACCOUNT_LINKED_TEMPLATE = "account-linked";

/** `account-linked:<history id>:<account id>:<link time in ms>`. */
export const accountLinkedKey = (medicalHistoryId: string, account: string, linkedAt: Date) =>
  `${ACCOUNT_LINKED_TEMPLATE}:${medicalHistoryId}:${account}:${linkedAt.getTime()}`;

export type AccountLinkedEvent = {
  medicalHistoryId: string;
  practiceId: string;
  account: string;
  linkedAt: Date;
};

/** Never rejects; the returned promise lets a test wait, the link never does. */
export const queueAccountLinkedEmail = async (event: AccountLinkedEvent): Promise<void> => {
  try {
    // Only the practice's name, asked for with the history's own practice id
    // (never a request's), so one practice's name never reaches another's.
    const { practiceName } = await fetchEmailNames(event.practiceId).catch(() => ({ practiceName: undefined }));
    await queueEmail("medical-histories", {
      template: ACCOUNT_LINKED_TEMPLATE,
      to: { userId: event.account },
      data: practiceName ? { practiceName } : {},
      idempotencyKey: accountLinkedKey(event.medicalHistoryId, event.account, event.linkedAt),
    });
  } catch (error) {
    const status = error instanceof QueueEmailError ? (error.status ?? "no answer") : "error";
    logger.error(
      `The email ${ACCOUNT_LINKED_TEMPLATE} for patient record ${event.medicalHistoryId} could not be queued (${status})`
    );
  }
};
