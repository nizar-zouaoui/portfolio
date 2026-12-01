import type { ConfirmOptions } from "@nizar-repo/ui";

/**
 * The question asked before a delete is sent, for the app's confirmation
 * dialog. `title` is the short question ("Delete this appointment?"), `what`
 * completes the sentence "Delete ...?", for example `patient "Ann"`.
 */
const deleteConfirmation = (title: string, what: string): ConfirmOptions => ({
  title,
  message: `Delete ${what}? This cannot be undone.`,
  confirmLabel: "Delete",
  destructive: true,
});

export default deleteConfirmation;
