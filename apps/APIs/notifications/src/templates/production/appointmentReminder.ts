/**
 * appointment-reminder: to the patient, about a day before an appointment
 * that is still booked (an online booking, or one the practice made on a
 * patient record linked to the account). Data: the start and the practice's
 * time zone, and the names of the doctor and the practice when known.
 */
import {
  appointmentDetails,
  AppointmentNames,
  AppointmentTime,
  formatAppointmentTime,
  optionalNameField,
  patientAppointmentsLink,
  startsAtField,
  timeZoneField,
  withWhom,
} from "./appointmentFields";
import { button, detailsTable, emailBody, fallbackLine, heading, paragraphs } from "../parts";
import type { EmailTemplate } from "../registry";

export type AppointmentReminderData = AppointmentTime & AppointmentNames;

const CANNOT_COME = "If you cannot come, please tell the practice as soon as you can.";

export const appointmentReminder: EmailTemplate<AppointmentReminderData> = {
  name: "appointment-reminder",
  callers: ["medical-histories"],
  recipient: "confirmed",
  dataSchema: {
    startsAt: startsAtField,
    timeZone: timeZoneField,
    doctorName: optionalNameField,
    practiceName: optionalNameField,
  },
  texts: {
    en: {
      subject: (data) => `Reminder: your appointment${withWhom(data)} on ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `A reminder of your appointment${withWhom(data)} on ${formatAppointmentTime(data)}.`,
          "",
          `${CANNOT_COME} Your appointments:`,
          patientAppointmentsLink(context),
        ].join("\n"),
      html: (data, context) =>
        emailBody(
          heading("A reminder of your appointment"),
          paragraphs(CANNOT_COME),
          detailsTable(appointmentDetails(data)),
          button("My appointments", patientAppointmentsLink(context)),
          fallbackLine(patientAppointmentsLink(context))
        ),
    },
  },
};
