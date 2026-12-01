/**
 * Archive instead of delete (build step 6b): the questions asked before an
 * act or a patient is archived. Archiving hides the item from lists and from
 * booking, keeps everything that refers to it, and can be undone with
 * "Restore" under "Show archived".
 */

import type { ConfirmOptions } from "@nizar-repo/ui";

/** The question asked before an act is archived. */
export const archiveActConfirmation = (name: string) =>
  `Archive act "${name}"? It will be hidden from the act list, from new appointments and from online booking. ` +
  "Existing appointments keep it with the name and price they were made with. " +
  'You can restore it later under "Show archived".';

/** The question asked before a patient is archived. */
export const archivePatientConfirmation = (name: string) =>
  `Archive patient "${name}"? They will be hidden from the patient list and from matching suggestions for online bookings. ` +
  "Their medical history, appointments and any link to an online account are kept. " +
  'You can restore them later under "Show archived".';

/** The confirmation dialog before archiving (`question` from above). */
export const archiveConfirmation = (
  title: string,
  question: string,
): ConfirmOptions => ({
  title,
  message: question,
  confirmLabel: "Archive",
  destructive: true,
});
