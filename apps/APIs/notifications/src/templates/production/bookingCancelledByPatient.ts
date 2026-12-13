/**
 * booking-cancelled-by-patient: to the doctor, when a patient cancels their
 * online booking. Data: the start, the practice's time zone and the
 * patient's name as given at booking.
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
      html: (data, context) =>
        emailBody(
          heading("Online booking cancelled"),
          paragraphs(`${data.patientName} cancelled their online booking. The time is free again.`),
          detailsTable(appointmentDetails(data)),
          button("Online bookings", practiceBookingsLink(context)),
          fallbackLine(practiceBookingsLink(context))
        ),
    },
  },
};
