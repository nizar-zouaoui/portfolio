/**
 * booking-cancelled-by-patient: to the doctor, when a patient cancels their
 * online booking. Data: the start, the practice's time zone and the
 * patient's name as given at booking.
 */
import {
  AppointmentTime,
  BUTTON_STYLE,
  formatAppointmentTime,
  patientNameField,
  practiceBookingsLink,
  startsAtField,
  timeZoneField,
} from "./appointmentFields";
import type { EmailTemplate } from "../registry";
import { html } from "../safeText";

export type BookingCancelledByPatientData = AppointmentTime & { patientName: string };

export const bookingCancelledByPatient: EmailTemplate<BookingCancelledByPatientData> = {
  name: "booking-cancelled-by-patient",
  callers: ["medical-histories"],
  recipient: "confirmed",
  dataSchema: { startsAt: startsAtField, timeZone: timeZoneField, patientName: patientNameField },
  texts: {
    en: {
      subject: (data) => `Online booking cancelled: ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `${data.patientName} cancelled their online booking of ${formatAppointmentTime(data)}. The time is free again.`,
          "",
          "Your online bookings:",
          practiceBookingsLink(context),
        ].join("\n"),
      html: (data, context) => html`<p style="margin:0 0 16px;">${data.patientName} cancelled their online booking of <strong>${formatAppointmentTime(data)}</strong>. The time is free again.</p>
<p style="margin:0;"><a href="${practiceBookingsLink(context)}" style="${BUTTON_STYLE}">Online bookings</a></p>`,
    },
  },
};
