/**
 * email-change-confirmation: the link that confirms a new address the
 * account asked for; sent to that pending address only. Using it makes the
 * new address the login address. Data: the link's token and how long it
 * works.
 */
import { confirmLink, hoursText, tokenField, validHoursField } from "./fields";
import { button, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type EmailChangeConfirmationData = { token: string; validHours: number };

const CONFIRM_STEP =
  'Please confirm it: open the link below, then press "Confirm this email address" on the page.';
const UNTIL_THEN = (validHours: number) =>
  `Until then, you keep signing in with your current address. The link works once, for ${hoursText(validHours)}.`;
const IGNORE =
  "If you did not ask for this, you can ignore this email: the account does not change without the link.";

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
          "Confirm your new email address",
          "",
          `You asked to use this address for your ${context.appName} account.`,
          CONFIRM_STEP,
          confirmLink(token, context),
          "",
          UNTIL_THEN(validHours),
          IGNORE,
        ].join("\n"),
      html: ({ token, validHours }, context) =>
        emailBody(
          heading("Confirm your new email address"),
          paragraphs(`You asked to use this address for your ${context.appName} account.`, CONFIRM_STEP),
          button("Confirm my new address", confirmLink(token, context)),
          fallbackLine(confirmLink(token, context)),
          smallPrint(UNTIL_THEN(validHours), IGNORE)
        ),
    },
  },
};
