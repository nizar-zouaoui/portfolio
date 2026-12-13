/**
 * password-changed: a notice that the account's password was changed and
 * every device signed out, sent by the auth API after a password reset. It
 * holds no link with a token: what to do if it was not the reader points to
 * the forgot-password page, where they ask for a link of their own. No data.
 */
import { forgotPasswordLink } from "./fields";
import { button, callout, emailBody, fallbackLine, heading, paragraphs } from "../parts";
import type { EmailTemplate } from "../registry";

export type PasswordChangedData = Record<string, never>;

const IF_YOU = "If it was you, there is nothing to do: sign in with your new password.";
const IF_NOT_YOU =
  "Someone else can read your email or knew how to reach this account. Reset your password now, and also secure this mailbox (change its password).";

export const passwordChanged: EmailTemplate<PasswordChangedData> = {
  name: "password-changed",
  callers: ["auth"],
  // Only to a confirmed address (C57). A reset confirms the address before
  // this notice is queued, so it always reaches the account after a reset.
  recipient: "confirmed",
  dataSchema: {},
  texts: {
    en: {
      subject: (_data, { appName }) => `Your ${appName} password was changed`,
      text: (_data, context) =>
        [
          "Password changed",
          "",
          `The password of your ${context.appName} account was just changed, and every device that was signed in to it was signed out.`,
          IF_YOU,
          "",
          `Was this not you? ${IF_NOT_YOU}`,
          forgotPasswordLink(context),
        ].join("\n"),
      html: (_data, context) =>
        emailBody(
          heading("Password changed"),
          paragraphs(
            `The password of your ${context.appName} account was just changed, and every device that was signed in to it was signed out.`,
            IF_YOU
          ),
          callout({ tone: "warning", title: "Was this not you?", body: IF_NOT_YOU }),
          button("Reset your password now", forgotPasswordLink(context)),
          fallbackLine(forgotPasswordLink(context))
        ),
    },
  },
};
