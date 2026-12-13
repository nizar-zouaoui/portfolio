/**
 * booking-moved: to the patient, when the practice moves their online
 * booking to another start. Data: the NEW start and the practice's time
 * zone, and the names when known.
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

export type BookingMovedData = AppointmentTime & AppointmentNames;

const NOT_SUITABLE = "If the new time does not suit you, call the practice.";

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
          `${NOT_SUITABLE} Your appointments:`,
          patientAppointmentsLink(context),
        ].join("\n"),
      html: (data, context) =>
        emailBody(
          heading("Your appointment was moved"),
          paragraphs("The practice moved your appointment. Its new time is below.", NOT_SUITABLE),
          detailsTable(appointmentDetails(data)),
          button("My appointments", patientAppointmentsLink(context)),
          fallbackLine(patientAppointmentsLink(context))
        ),
    },
  },
};
