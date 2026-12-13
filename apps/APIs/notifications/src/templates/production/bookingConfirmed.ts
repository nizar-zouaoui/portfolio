/**
 * booking-confirmed: to the patient, when their online booking is made.
 * Data: the start (an instant) and the practice's time zone, and the names
 * of the doctor and the practice when known. No act, price, note or phone
 * number; a link to the patient's appointments page.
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
import { button, detailsTable, emailBody, fallbackLine, heading, paragraphs, smallPrint } from "../parts";
import type { EmailTemplate } from "../registry";

export type BookingConfirmedData = AppointmentTime & AppointmentNames;

const SEE_IT = "You can see it, and cancel it while the practice allows, in your appointments.";

export const bookingConfirmed: EmailTemplate<BookingConfirmedData> = {
  name: "booking-confirmed",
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
      subject: (data) => `Your appointment${withWhom(data)} is booked: ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `Your appointment${withWhom(data)} is booked for ${formatAppointmentTime(data)}.`,
          "",
          `${SEE_IT} Your appointments:`,
          patientAppointmentsLink(context),
          "",
          `If you did not book this appointment, sign in to ${context.appName} and cancel it, or call the practice.`,
        ].join("\n"),
      html: (data, context) =>
        emailBody(
          heading("Your appointment is booked"),
          paragraphs(SEE_IT),
          detailsTable(appointmentDetails(data)),
          button("My appointments", patientAppointmentsLink(context)),
          fallbackLine(patientAppointmentsLink(context)),
          smallPrint(
            `If you did not book this appointment, sign in to ${context.appName} and cancel it, or call the practice.`
          )
        ),
    },
  },
};
