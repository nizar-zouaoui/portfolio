/**
 * doctor-application-refused: to the applicant's account, when an
 * administrator refuses the doctor application. No data, and never any text
 * an administrator typed (the reason): the application page shows what there
 * is to see to the applicant.
 */
import { applicationLink } from "./accountFields";
import { BUTTON_STYLE } from "./appointmentFields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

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
      html: (_data, context) => html`<p style="margin:0 0 16px;">Your doctor application on ${context.appName} was not approved.</p>
<p style="margin:0 0 16px;">The details are on your application page.</p>
<p style="margin:0;"><a href="${applicationLink(context)}" style="${BUTTON_STYLE}">My application</a></p>`,
    },
  },
};
