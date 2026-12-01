/**
 * doctor-application-approved: to the applicant's account, when an
 * administrator approves the doctor application (and the account has become
 * a doctor of its practice). No data: it says nothing an administrator
 * typed; a link to the dashboard, no token.
 */
import { dashboardLink } from "./accountFields";
import { BUTTON_STYLE } from "./appointmentFields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type DoctorApplicationApprovedData = Record<string, never>;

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
          "If it does not open for you yet, sign out and sign in again.",
        ].join("\n"),
      html: (_data, context) => html`<p style="margin:0 0 16px;">Your doctor application on ${context.appName} was approved. The dashboard is now available to your account.</p>
<p style="margin:0 0 16px;"><a href="${dashboardLink(context)}" style="${BUTTON_STYLE}">Open the dashboard</a></p>
<p style="margin:0;font-size:14px;color:#52606d;">If it does not open for you yet, sign out and sign in again.</p>`,
    },
  },
};
