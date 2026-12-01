/**
 * password-changed: a notice that the account's password was changed and
 * every device signed out, sent by the auth API after a password reset. It
 * holds no link with a token: what to do if it was not the reader points to
 * the forgot-password page, where they ask for a link of their own. No data.
 */
import { forgotPasswordLink } from "./fields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type PasswordChangedData = Record<string, never>;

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
          `The password of your ${context.appName} account was just changed, and every device that was signed in to it was signed out.`,
          "",
          "If it was you, there is nothing to do: sign in with your new password.",
          "If it was not you, someone else can read your email or knew how to reach this account. Reset your password now, from this page:",
          forgotPasswordLink(context),
          "and also secure this mailbox (change its password).",
        ].join("\n"),
      html: (_data, context) => html`<p style="margin:0 0 16px;">The password of your ${context.appName} account was just changed, and every device that was signed in to it was signed out.</p>
<p style="margin:0 0 16px;">If it was you, there is nothing to do: sign in with your new password.</p>
<p style="margin:0;">If it was not you, someone else can read your email or knew how to reach this account. <a href="${forgotPasswordLink(context)}" style="color:#0b6e75;">Reset your password now</a>, and also secure this mailbox (change its password).</p>`,
    },
  },
};
