/**
 * email-confirmation: the link that confirms the account's address, sent
 * by the auth API at sign-up, on request, and after an administrator
 * changed the address. Data: the link's token and how long it works.
 */
import { confirmLink, hoursText, tokenField, validHoursField } from "./fields";
import { button, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type EmailConfirmationData = { token: string; validHours: number };

const CONFIRM_STEP = 'Open the link below, then press "Confirm this email address" on the page that opens.';
const YOU_NEED =
  "You need a confirmed address to book appointments online, to have your account linked to your patient record, and to apply as a dentist.";
const IGNORE = "If you did not create an account, you can ignore this email: nothing happens without the link.";
const onlyIfYou = (validHours: number) =>
  `Confirm only if you created the account yourself. The link works once, for ${hoursText(validHours)}.`;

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
          "Confirm your email address",
          "",
          `Welcome to ${context.appName}.`,
          CONFIRM_STEP,
          confirmLink(token, context),
          "",
          onlyIfYou(validHours),
          YOU_NEED,
          IGNORE,
        ].join("\n"),
      html: ({ token, validHours }, context) =>
        emailBody(
          heading("Confirm your email address"),
          paragraphs(`Welcome to ${context.appName}.`, CONFIRM_STEP),
          button("Confirm my email address", confirmLink(token, context)),
          fallbackLine(confirmLink(token, context)),
          smallPrint(onlyIfYou(validHours), YOU_NEED, IGNORE)
        ),
    },
  },
};
