/**
 * booking-received: to the doctor, when a patient books online with them.
 * Data: the start, the practice's time zone and the patient's name as given
 * at booking. No act, price, note or phone number: the dashboard shows the
 * rest to a signed-in member of the practice.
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

export type BookingReceivedData = AppointmentTime & { patientName: string };

export const bookingReceived: EmailTemplate<BookingReceivedData> = {
  name: "booking-received",
  callers: ["medical-histories"],
  recipient: "confirmed",
  dataSchema: { startsAt: startsAtField, timeZone: timeZoneField, patientName: patientNameField },
  texts: {
    en: {
      subject: (data) => `New online booking: ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `${data.patientName} booked an appointment with you online for ${formatAppointmentTime(data)}.`,
          "",
          "See the booking in your online bookings:",
          practiceBookingsLink(context),
        ].join("\n"),
      html: (data, context) => html`<p style="margin:0 0 16px;">${data.patientName} booked an appointment with you online for <strong>${formatAppointmentTime(data)}</strong>.</p>
<p style="margin:0;"><a href="${practiceBookingsLink(context)}" style="${BUTTON_STYLE}">Online bookings</a></p>`,
    },
  },
};
