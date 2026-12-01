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
  <Notice
    tone="warning"
    role={live === "alert" ? "alert" : undefined}
    title={WHAT[action]}
    actions={<ResendLink />}
  >
    <span className="mt-1 block">{EMAIL_NOT_CONFIRMED_MESSAGE}</span>
    <span className="mt-1 block">Once you opened the link, even in another browser, try again here.</span>
  </Notice>
);

export default ConfirmEmailPrompt;
