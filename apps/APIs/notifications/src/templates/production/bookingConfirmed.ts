/**
 * booking-confirmed: to the patient, when their online booking is made.
 * Data: the start (an instant) and the practice's time zone. No act, price,
 * note or phone number; a link to the patient's appointments page.
 */
import {
  AppointmentTime,
  BUTTON_STYLE,
  formatAppointmentTime,
  patientAppointmentsLink,
  startsAtField,
  timeZoneField,
} from "./appointmentFields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type BookingConfirmedData = AppointmentTime;

export const bookingConfirmed: EmailTemplate<BookingConfirmedData> = {
  name: "booking-confirmed",
  recipient: "confirmed",
  dataSchema: { startsAt: startsAtField, timeZone: timeZoneField },
  texts: {
    en: {
      subject: (data) => `Your appointment is booked: ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `Your appointment is booked for ${formatAppointmentTime(data)}.`,
          "",
          "You can see it, and cancel it while the practice allows, in your appointments:",
          patientAppointmentsLink(context),
          "",
          `If you did not book this appointment, sign in to ${context.appName} and cancel it, or call the practice.`,
        ].join("\n"),
      html: (data, context) => html`<p style="margin:0 0 16px;">Your appointment is booked for <strong>${formatAppointmentTime(data)}</strong>.</p>
<p style="margin:0 0 16px;">You can see it, and cancel it while the practice allows, in your appointments.</p>
<p style="margin:0 0 16px;"><a href="${patientAppointmentsLink(context)}" style="${BUTTON_STYLE}">My appointments</a></p>
<p style="margin:0;font-size:14px;color:#52606d;">If you did not book this appointment, sign in to ${context.appName} and cancel it, or call the practice.</p>`,
    },
  },
};
