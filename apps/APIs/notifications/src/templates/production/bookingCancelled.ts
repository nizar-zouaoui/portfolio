/**
 * booking-cancelled: to the patient, when their online booking is cancelled,
 * by themselves or by the practice (the email says which). Data: the start,
 * the practice's time zone, who cancelled, and the names when known.
 */
import {
  appointmentDetails,
  AppointmentNames,
  AppointmentTime,
  cancelledByField,
  formatAppointmentTime,
  optionalNameField,
  patientAppointmentsLink,
  startsAtField,
  timeZoneField,
  withWhom,
} from "./appointmentFields";
import { button, detailsTable, emailBody, fallbackLine, heading, paragraphs } from "../parts";
import type { EmailTemplate } from "../registry";

export type BookingCancelledData = AppointmentTime &
  AppointmentNames & { cancelledBy: "patient" | "practice" };

const who = ({ cancelledBy }: BookingCancelledData) =>
  cancelledBy === "patient" ? "You cancelled" : "The practice cancelled";

const next = ({ cancelledBy }: BookingCancelledData) =>
  cancelledBy === "practice"
    ? "To find another time, book again or call the practice."
    : "If you want another time, you can book again.";

export const bookingCancelled: EmailTemplate<BookingCancelledData> = {
  name: "booking-cancelled",
  callers: ["medical-histories"],
  recipient: "confirmed",
  dataSchema: {
    startsAt: startsAtField,
    timeZone: timeZoneField,
    cancelledBy: cancelledByField,
    doctorName: optionalNameField,
    practiceName: optionalNameField,
  },
  texts: {
    en: {
      subject: (data) => `Appointment cancelled: ${formatAppointmentTime(data)}`,
      text: (data, context) =>
        [
          `${who(data)} your appointment${withWhom(data)} on ${formatAppointmentTime(data)}.`,
          "",
          `${next(data)} Your appointments:`,
          patientAppointmentsLink(context),
        ].join("\n"),
      html: (data, context) =>
        emailBody(
          heading("Your appointment was cancelled"),
          paragraphs(`${who(data)} this appointment.`, next(data)),
          detailsTable(appointmentDetails(data)),
          button("My appointments", patientAppointmentsLink(context)),
          fallbackLine(patientAppointmentsLink(context))
        ),
    },
  },
};
