/**
 * account-linked: to the account a practice linked to a patient record.
 * Data: the practice's name, optional (read by the medical-histories API
 * from the practices API; left out when that fails). Nothing from the record
 * itself: no name, birth date or phone number. It says what the link means
 * and where the account removes it (the client's appointments page).
 */
import { appointmentsLink, REMOVE_CONNECTION_LABEL } from "./accountFields";
import { BUTTON_STYLE, optionalNameField } from "./appointmentFields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type AccountLinkedData = { practiceName?: string };

const who = ({ practiceName }: AccountLinkedData) => practiceName ?? "A practice";

const UNDO =
  "(it shows once the practice has entered one; until then, contact the practice). Your own online bookings stay, and the practice keeps its record.";

export const accountLinked: EmailTemplate<AccountLinkedData> = {
  name: "account-linked",
  callers: ["medical-histories"],
  recipient: "confirmed",
  dataSchema: { practiceName: optionalNameField },
  texts: {
    en: {
      subject: (data, { appName }) =>
        data.practiceName
          ? `${data.practiceName} linked your ${appName} account to a patient record`
          : `A practice linked your ${appName} account to a patient record`,
      text: (data, context) =>
        [
          `${who(data)} linked your ${context.appName} account to a patient record.`,
          "",
          "From now on, the appointments the practice enters for this record appear under your appointments:",
          appointmentsLink(context),
          "",
          `If this is wrong, open your appointments and choose "${REMOVE_CONNECTION_LABEL}" under an appointment the practice entered ${UNDO}`,
        ].join("\n"),
      html: (data, context) => html`<p style="margin:0 0 16px;">${who(data)} linked your ${context.appName} account to a patient record.</p>
<p style="margin:0 0 16px;">From now on, the appointments the practice enters for this record appear under your appointments.</p>
<p style="margin:0 0 16px;"><a href="${appointmentsLink(context)}" style="${BUTTON_STYLE}">My appointments</a></p>
<p style="margin:0;font-size:14px;color:#52606d;">If this is wrong, open your appointments and choose "${REMOVE_CONNECTION_LABEL}" under an appointment the practice entered ${UNDO}</p>`,
    },
  },
};
