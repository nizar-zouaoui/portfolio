/**
 * doctor-application-refused: to the applicant's account, when an
 * administrator refuses the doctor application. No data, and never any text
 * an administrator typed (the reason): the application page shows what there
 * is to see to the applicant.
 */
import { applicationLink } from "./accountFields";
import { button, emailBody, fallbackLine, heading, paragraphs } from "../parts";
import type { EmailTemplate } from "../registry";

export type DoctorApplicationRefusedData = Record<string, never>;

export const doctorApplicationRefused: EmailTemplate<DoctorApplicationRefusedData> = {
  name: "doctor-application-refused",
  callers: ["practices"],
  recipient: "confirmed",
  dataSchema: {},
  texts: {
    en: {
      subject: (_data, { appName }) => `Your ${appName} doctor application was not approved`,
      text: (_data, context) =>
        [
          `Your doctor application on ${context.appName} was not approved.`,
          "",
          "The details are on your application page:",
          applicationLink(context),
        ].join("\n"),
      html: (_data, context) =>
        emailBody(
          heading("Your doctor application was not approved"),
          paragraphs("The details are on your application page."),
          button("My application", applicationLink(context)),
          fallbackLine(applicationLink(context))
        ),
    },
  },
};
