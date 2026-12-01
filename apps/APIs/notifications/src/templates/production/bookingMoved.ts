/**
 * booking-moved: to the patient, when the practice moves their online
 * booking to another start. Data: the NEW start and the practice's time zone.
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

export type BookingMovedData = AppointmentTime & AppointmentNames;

export const bookingMoved: EmailTemplate<BookingMovedData> = {
  name: "booking-moved",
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
      subject: (data) => `Your appointment was moved to ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `The practice moved your appointment${withWhom(data)}. Its new time is ${formatAppointmentTime(data)}.`,
          "",
          "If the new time does not suit you, call the practice. Your appointments:",
          patientAppointmentsLink(context),
        ].join("\n"),
      html: (data, context) => html`<p style="margin:0 0 16px;">The practice moved your appointment${withWhom(data)}. Its new time is <strong>${formatAppointmentTime(data)}</strong>.</p>
<p style="margin:0 0 16px;">If the new time does not suit you, call the practice.</p>
<p style="margin:0;"><a href="${patientAppointmentsLink(context)}" style="${BUTTON_STYLE}">My appointments</a></p>`,
    },
  },
};
