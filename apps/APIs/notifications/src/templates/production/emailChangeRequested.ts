/**
 * email-change-requested: a notice to the account's current address that a
 * change to another address was asked for. It holds no link to confirm and
 * shows the new address only partly (the auth API masks it before queueing:
 * the full address never reaches this email's data). Data: the masked
 * address and how long the link sent to it works.
 */
import { hoursText, validHoursField } from "./fields";
import { button, callout, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type EmailChangeRequestedData = { maskedNewEmail: string; validHours: number };

const IF_YOU = "If it was you, there is nothing to do and you can ignore this email.";
const IF_NOT_YOU = "Sign in, cancel the pending change in your profile and sign out everywhere.";

export const emailChangeRequested: EmailTemplate<EmailChangeRequestedData> = {
  name: "email-change-requested",
  callers: ["auth"],
  // Only to a confirmed address (C57): an address nobody proved is theirs
  // protects nobody, so the notice is skipped for it.
  recipient: "confirmed",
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
          "A change of your email address was requested",
          "",
          `Someone signed in to your ${context.appName} account asked to change its email address to ${maskedNewEmail}.`,
          `The change only happens if the link we sent to that address is opened and confirmed within ${hoursText(validHours)}. Until then, the account keeps this address.`,
          "",
          `If it was not you: ${IF_NOT_YOU}`,
          context.link("/profile"),
          "",
          IF_YOU,
        ].join("\n"),
      html: ({ maskedNewEmail, validHours }, context) =>
        emailBody(
          heading("A change of your email address was requested"),
          paragraphs(
            `Someone signed in to your ${context.appName} account asked to change its email address to ${maskedNewEmail}.`,
            `The change only happens if the link we sent to that address is opened and confirmed within ${hoursText(validHours)}. Until then, the account keeps this address.`
          ),
          callout({ tone: "warning", title: "If it was not you", body: IF_NOT_YOU }),
          button("Open your profile", context.link("/profile")),
          fallbackLine(context.link("/profile")),
          smallPrint(IF_YOU)
        ),
    },
  },
};
