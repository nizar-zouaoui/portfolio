"use client";
import { Notice } from "@nizar-repo/ui";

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
  /**
   * The button for a new link (default). Left out where the shell's warning
   * bar above already offers it (the application page, f06-01a).
   */
  resend?: boolean;
};

const WHAT: Record<Props["action"], string> = {
  book: "Before you can book online, please confirm your email address.",
  apply: "Before you can send your application, please confirm your email address.",
};

/**
 * What the booking and application pages show instead of the server's 403
 * for an account whose address is not confirmed: a warning Notice that says
 * what to do, with the button to get a new link.
 */
const ConfirmEmailPrompt = ({ action, live = "alert", resend = true }: Props) => (
  <Notice
    tone="warning"
    role={live === "alert" ? "alert" : undefined}
    title={WHAT[action]}
    actions={resend ? <ResendLink /> : undefined}
  >
    {`${EMAIL_NOT_CONFIRMED_MESSAGE} Once you opened the link, even in another browser, try again here.`}
  </Notice>
);

export default ConfirmEmailPrompt;
