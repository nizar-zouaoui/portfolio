"use client";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";

import ResendLink from "./ResendLink";

type Props = {
  /** What the account tried (or is about to try) to do, for the first sentence. */
  action: "book" | "apply";
  /**
   * "alert" (default) when it answers a refused request, so it is read out
   * at once; "none" when the page shows it from the start.
   */
  live?: "alert" | "none";
};

const WHAT: Record<Props["action"], string> = {
  book: "Before you can book online, please confirm your email address.",
  apply: "Before you can send your application, please confirm your email address.",
};

/**
 * What the booking and application pages show instead of the server's 403
 * for an account whose address is not confirmed: what to do, and the
 * button to get a new link.
 */
const ConfirmEmailPrompt = ({ action, live = "alert" }: Props) => (
  <div
    role={live === "alert" ? "alert" : undefined}
    className="space-y-3 rounded-lg border border-warning-300 bg-warning-50 dark:border-warning-700 dark:bg-warning-900/30 p-4"
  >
    <p className="font-medium text-gray-900 dark:text-white">{WHAT[action]}</p>
    <p className="text-sm text-gray-700 dark:text-gray-300">{EMAIL_NOT_CONFIRMED_MESSAGE}</p>
    <p className="text-sm text-gray-700 dark:text-gray-300">
      Once you opened the link, even in another browser, try again here.
    </p>
    <ResendLink />
  </div>
);

export default ConfirmEmailPrompt;
