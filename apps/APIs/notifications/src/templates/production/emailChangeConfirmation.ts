/**
 * email-change-confirmation: the link that confirms a new address the
 * account asked for; sent to that pending address only. Using it makes the
 * new address the login address. Data: the link's token and how long it
 * works.
 */
import { confirmLink, hoursText, tokenField, validHoursField } from "./fields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type EmailChangeConfirmationData = { token: string; validHours: number };

export const emailChangeConfirmation: EmailTemplate<EmailChangeConfirmationData> = {
  name: "email-change-confirmation",
  callers: ["auth"],
  recipient: "pending",
  dataSchema: { token: tokenField, validHours: validHoursField },
  texts: {
    en: {
      subject: (_data, { appName }) => `Confirm your new email address for ${appName}`,
      text: ({ token, validHours }, context) =>
        [
          `You asked to use this address for your ${context.appName} account.`,
          "",
          "Please confirm it: open this link, then press \"Confirm this email address\" on the page.",
          confirmLink(token, context),
          "",
          `Until then, you keep signing in with your current address. The link works once, for ${hoursText(validHours)}.`,
          "",
          "If you did not ask for this, you can ignore this email: the account does not change without the link.",
        ].join("\n"),
      html: ({ token, validHours }, context) => html`<p style="margin:0 0 16px;">You asked to use this address for your ${context.appName} account.</p>
<p style="margin:0 0 16px;">Please confirm it: open this link, then press "Confirm this email address" on the page.</p>
<p style="margin:0 0 16px;"><a href="${confirmLink(token, context)}" style="display:inline-block;background:#0b6e75;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Confirm my new address</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#52606d;">Or copy this link into your browser: ${confirmLink(token, context)}</p>
<p style="margin:0 0 16px;">Until then, you keep signing in with your current address. The link works once, for ${hoursText(validHours)}.</p>
<p style="margin:0;font-size:14px;color:#52606d;">If you did not ask for this, you can ignore this email: the account does not change without the link.</p>`,
    },
  },
};
