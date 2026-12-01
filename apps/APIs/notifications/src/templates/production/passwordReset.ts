/**
 * password-reset: the link that sets a new password, sent by the auth API
 * when someone asks for it on the forgot-password page. Data: the link's
 * token and how many minutes it works.
 */
import { minutesText, resetLink, tokenField, validMinutesField } from "./fields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type PasswordResetData = { token: string; validMinutes: number };

export const passwordReset: EmailTemplate<PasswordResetData> = {
  name: "password-reset",
  callers: ["auth"],
  recipient: "any",
  recipientReason:
    "Receiving it is what proves the mailbox is the account's (criterion C57 names it as one of the two exceptions): someone who forgot their password may never have confirmed their address.",
  dataSchema: { token: tokenField, validMinutes: validMinutesField },
  texts: {
    en: {
      subject: (_data, { appName }) => `Reset your ${appName} password`,
      text: ({ token, validMinutes }, context) =>
        [
          `Someone asked to reset the password of the ${context.appName} account that uses this email address.`,
          "",
          "To choose a new password, open this link:",
          resetLink(token, context),
          "",
          `The link works once, for ${minutesText(validMinutes)}. Once the password is changed, every device signed in to the account is signed out.`,
          "",
          "If you did not ask for this, you can ignore this email: your password stays as it is.",
        ].join("\n"),
      html: ({ token, validMinutes }, context) => html`<p style="margin:0 0 16px;">Someone asked to reset the password of the ${context.appName} account that uses this email address.</p>
<p style="margin:0 0 16px;">To choose a new password, open this link:</p>
<p style="margin:0 0 16px;"><a href="${resetLink(token, context)}" style="display:inline-block;background:#0b6e75;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Choose a new password</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#52606d;">Or copy this link into your browser: ${resetLink(token, context)}</p>
<p style="margin:0 0 16px;">The link works once, for ${minutesText(validMinutes)}. Once the password is changed, every device signed in to the account is signed out.</p>
<p style="margin:0;font-size:14px;color:#52606d;">If you did not ask for this, you can ignore this email: your password stays as it is.</p>`,
    },
  },
};
