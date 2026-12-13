/**
 * doctor-application-approved: to the applicant's account, when an
 * administrator approves the doctor application (and the account has become
 * a doctor of its practice). No data: it says nothing an administrator
 * typed; a link to the dashboard, no token.
 */
import { dashboardLink } from "./accountFields";
import { button, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type DoctorApplicationApprovedData = Record<string, never>;

const NOT_YET = "If it does not open for you yet, sign out and sign in again.";

export const doctorApplicationApproved: EmailTemplate<DoctorApplicationApprovedData> = {
  name: "doctor-application-approved",
  callers: ["practices"],
  recipient: "confirmed",
  dataSchema: {},
  texts: {
    en: {
      subject: (_data, { appName }) => `Your ${appName} doctor application was approved`,
      text: (_data, context) =>
        [
          `Your doctor application on ${context.appName} was approved. The dashboard is now available to your account.`,
          "",
          "Open the dashboard:",
          dashboardLink(context),
          "",
          NOT_YET,
        ].join("\n"),
      html: (_data, context) =>
        emailBody(
          heading("Your doctor application was approved"),
          paragraphs("The dashboard is now available to your account."),
          button("Open the dashboard", dashboardLink(context)),
          fallbackLine(dashboardLink(context)),
          smallPrint(NOT_YET)
        ),
    },
  },
};
