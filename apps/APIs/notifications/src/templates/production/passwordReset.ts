/**
 * password-reset: the link that sets a new password, sent by the auth API
 * when someone asks for it on the forgot-password page. Data: the link's
 * token and how many minutes it works.
 */
import { minutesText, resetLink, tokenField, validMinutesField } from "./fields";
import { button, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type PasswordResetData = { token: string; validMinutes: number };

const ONCE = (validMinutes: number) =>
  `The link works once, for ${minutesText(validMinutes)}. Once the password is changed, every device signed in to the account is signed out.`;
const IGNORE = "If you did not ask for this, you can ignore this email: your password stays as it is.";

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
          "Reset your password",
          "",
          `Someone asked to reset the password of the ${context.appName} account that uses this email address.`,
          "To choose a new password, open the link below:",
          resetLink(token, context),
          "",
          ONCE(validMinutes),
          IGNORE,
        ].join("\n"),
      html: ({ token, validMinutes }, context) =>
        emailBody(
          heading("Reset your password"),
          paragraphs(
            `Someone asked to reset the password of the ${context.appName} account that uses this email address.`,
            "To choose a new password, open the link below."
          ),
          button("Choose a new password", resetLink(token, context)),
          fallbackLine(resetLink(token, context)),
          smallPrint(ONCE(validMinutes), IGNORE)
        ),
    },
  },
};
