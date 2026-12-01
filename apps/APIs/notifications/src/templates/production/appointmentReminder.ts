/**
 * appointment-reminder: to the patient, about a day before an appointment
 * that is still booked (an online booking, or one the practice made on a
 * patient record linked to the account). Data: the start and the practice's
 * time zone.
 */
import {
  AppointmentNames,
  AppointmentTime,
  BUTTON_STYLE,
  formatAppointmentTime,
  optionalNameField,
  patientAppointmentsLink,
  startsAtField,
  timeZoneField,
  withWhom,
} from "./appointmentFields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type AppointmentReminderData = AppointmentTime & AppointmentNames;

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
          "If you cannot come, please tell the practice as soon as you can. Your appointments:",
          patientAppointmentsLink(context),
        ].join("\n"),
      html: (data, context) => html`<p style="margin:0 0 16px;">A reminder of your appointment${withWhom(data)} on <strong>${formatAppointmentTime(data)}</strong>.</p>
<p style="margin:0 0 16px;">If you cannot come, please tell the practice as soon as you can.</p>
<p style="margin:0;"><a href="${patientAppointmentsLink(context)}" style="${BUTTON_STYLE}">My appointments</a></p>`,
    },
  },
};
