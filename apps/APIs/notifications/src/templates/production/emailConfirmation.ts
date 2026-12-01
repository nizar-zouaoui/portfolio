/**
 * email-confirmation: the link that confirms the account's address, sent
 * by the auth API at sign-up, on request, and after an administrator
 * changed the address. Data: the link's token and how long it works.
 */
import { confirmLink, hoursText, tokenField, validHoursField } from "./fields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type EmailConfirmationData = { token: string; validHours: number };

export const emailConfirmation: EmailTemplate<EmailConfirmationData> = {
  name: "email-confirmation",
  callers: ["auth"],
  recipient: "any",
  recipientReason:
    "Its purpose is to confirm the account's address, which is not confirmed until this link is used.",
  dataSchema: { token: tokenField, validHours: validHoursField },
  texts: {
    en: {
      subject: (_data, { appName }) => `Confirm your email address for ${appName}`,
      text: ({ token, validHours }, context) =>
        [
          `Welcome to ${context.appName}.`,
          "",
          "Please confirm your email address: open this link, then press \"Confirm this email address\" on the page.",
          confirmLink(token, context),
          "",
          `Confirm only if you created the account yourself. The link works once, for ${hoursText(validHours)}. You need a confirmed address to book appointments online, to have your account linked to your patient record, and to apply as a dentist.`,
          "",
          "If you did not create an account, you can ignore this email: nothing happens without the link.",
        ].join("\n"),
      html: ({ token, validHours }, context) => html`<p style="margin:0 0 16px;">Welcome to ${context.appName}.</p>
<p style="margin:0 0 16px;">Please confirm your email address: open this link, then press "Confirm this email address" on the page.</p>
<p style="margin:0 0 16px;"><a href="${confirmLink(token, context)}" style="display:inline-block;background:#0b6e75;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;">Confirm my email address</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#52606d;">Or copy this link into your browser: ${confirmLink(token, context)}</p>
<p style="margin:0 0 16px;">Confirm only if you created the account yourself. The link works once, for ${hoursText(validHours)}. You need a confirmed address to book appointments online, to have your account linked to your patient record, and to apply as a dentist.</p>
<p style="margin:0;font-size:14px;color:#52606d;">If you did not create an account, you can ignore this email: nothing happens without the link.</p>`,
    },
  },
};
