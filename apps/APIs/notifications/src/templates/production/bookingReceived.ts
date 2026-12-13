/**
 * booking-received: to the doctor, when a patient books online with them.
 * Data: the start, the practice's time zone and the patient's name as given
 * at booking. No act, price, note or phone number: the dashboard shows the
 * rest to a signed-in member of the practice.
 */
import {
  appointmentDetails,
  AppointmentTime,
  formatAppointmentTime,
  patientNameField,
  practiceBookingsLink,
  startsAtField,
  timeZoneField,
} from "./appointmentFields";
import { button, detailsTable, emailBody, fallbackLine, heading, paragraphs } from "../parts";
import type { EmailTemplate } from "../registry";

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
      html: (data, context) =>
        emailBody(
          heading("New online booking"),
          paragraphs(`${data.patientName} booked an appointment with you online.`),
          detailsTable(appointmentDetails(data)),
          button("Online bookings", practiceBookingsLink(context)),
          fallbackLine(practiceBookingsLink(context))
        ),
    },
  },
};
