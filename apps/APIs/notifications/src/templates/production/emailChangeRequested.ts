/**
 * email-change-requested: a notice to the account's current address that a
 * change to another address was asked for. It holds no link and shows the
 * new address only partly (the auth API masks it before queueing: the full
 * address never reaches this email's data). Data: the masked address and
 * how long the link sent to it works.
 */
import { hoursText, validHoursField } from "./fields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type EmailChangeRequestedData = { maskedNewEmail: string; validHours: number };

export const emailChangeRequested: EmailTemplate<EmailChangeRequestedData> = {
  name: "email-change-requested",
  recipient: "any",
  recipientReason:
    "A security notice to the address the account signs in with now, so its owner learns of a change they may not have asked for, whether or not that address was ever confirmed.",
  dataSchema: {
    maskedNewEmail: {
      isString: { bail: true },
      isLength: { options: { min: 3, max: 120 } },
      // A masked address: no spaces, no markup, at least one "*".
      matches: { options: /^[^\s<>"'&]*\*[^\s<>"'&]*$/ },
    },
    validHours: validHoursField,
  },
  texts: {
    en: {
      subject: (_data, { appName }) => `A change of your ${appName} email address was requested`,
      text: ({ maskedNewEmail, validHours }, context) =>
        [
          `Someone signed in to your ${context.appName} account asked to change its email address to ${maskedNewEmail}.`,
          "",
          `The change only happens if the link we sent to that address is opened within ${hoursText(validHours)}. Until then, the account keeps this address.`,
          "",
          "If it was you, there is nothing to do and you can ignore this email.",
          "If it was not you, sign in, cancel the pending change in your profile and sign out everywhere.",
          context.link("/profile"),
        ].join("\n"),
      html: ({ maskedNewEmail, validHours }, context) => html`<p style="margin:0 0 16px;">Someone signed in to your ${context.appName} account asked to change its email address to <strong>${maskedNewEmail}</strong>.</p>
<p style="margin:0 0 16px;">The change only happens if the link we sent to that address is opened within ${hoursText(validHours)}. Until then, the account keeps this address.</p>
<p style="margin:0 0 16px;">If it was you, there is nothing to do and you can ignore this email.</p>
<p style="margin:0;">If it was not you, <a href="${context.link("/profile")}" style="color:#0b6e75;">sign in</a>, cancel the pending change in your profile and sign out everywhere.</p>`,
    },
  },
};
