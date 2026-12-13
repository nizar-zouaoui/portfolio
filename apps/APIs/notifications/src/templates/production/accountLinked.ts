/**
 * account-linked: to the account a practice linked to a patient record.
 * Data: the practice's name, optional (read by the medical-histories API
 * from the practices API; left out when that fails). Nothing from the record
 * itself: no name, birth date or phone number. It says what the link means
 * and where the account removes it (the client's appointments page).
 */
import { appointmentsLink, REMOVE_CONNECTION_LABEL } from "./accountFields";
import { optionalNameField } from "./appointmentFields";
import { button, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type AccountLinkedData = { practiceName?: string };

const who = ({ practiceName }: AccountLinkedData) => practiceName ?? "A practice";

const FROM_NOW_ON =
  "From now on, the appointments the practice enters for this record appear under your appointments.";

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
          `${FROM_NOW_ON} Your appointments:`,
          appointmentsLink(context),
          "",
          `If this is wrong, open your appointments and choose "${REMOVE_CONNECTION_LABEL}" under an appointment the practice entered ${UNDO}`,
        ].join("\n"),
      html: (data, context) =>
        emailBody(
          heading("Your account was linked to a patient record"),
          paragraphs(`${who(data)} linked your ${context.appName} account to a patient record.`, FROM_NOW_ON),
          button("My appointments", appointmentsLink(context)),
          fallbackLine(appointmentsLink(context)),
          smallPrint(
            `If this is wrong, open your appointments and choose "${REMOVE_CONNECTION_LABEL}" under an appointment the practice entered ${UNDO}`
          )
        ),
    },
  },
};
