/**
 * The words of the Calendar page: what a block says, its accessible name,
 * and the paths its links and the create flow lead to.
 */
import { CalendarAppointment } from "@nizar-repo/medical-histories-types";

import { CALENDAR_STATUS_LABELS } from "./calendarStatus";
import { dayLabel, localDateOf, timeOf } from "./calendarTime";

/** The query key of the calendar's appointments (under "appointments", which saving one refreshes). */
export const CALENDAR_QUERY_KEY = ["appointments", "calendar"] as const;

/** What the Calendar knows of a patient record (from the patients API). */
export type PatientRecord = {
  _id: string;
  fullName: string;
  medicalHistoryId: string;
  archived?: boolean;
};

export const UNKNOWN_PATIENT = "Unknown patient";

/** The patient's name an appointment shows: the booking's, or its record's. */
export const patientNameOf = (
  appointment: CalendarAppointment,
  record?: PatientRecord,
) => appointment.patientName ?? record?.fullName ?? UNKNOWN_PATIENT;

/** "Check-up, Filling", or "No act". */
export const actsOf = (appointment: CalendarAppointment) =>
  appointment.acts
    .map((act) => act.name)
    .filter(Boolean)
    .join(", ") || "No act";

/** "Tuesday 2 December 09:00 to 09:30" in `timeZone` (the end's day too when it is another). */
export const whenOf = (appointment: CalendarAppointment, timeZone: string) => {
  const start = new Date(appointment.startsAt).getTime();
  const end = new Date(appointment.endsAt).getTime();
  const startDate = localDateOf(start, timeZone);
  const endDate = localDateOf(end, timeZone);
  const endText =
    endDate === startDate
      ? timeOf(end, timeZone)
      : `${dayLabel(endDate)} ${timeOf(end, timeZone)}`;
  return `${dayLabel(startDate)} ${timeOf(start, timeZone)} to ${endText}`;
};

/**
 * The accessible name of an appointment's block: "Appointment, Tuesday 2
 * December 09:00 to 09:30, Leila Mansouri, Check-up, Booked".
 */
export const blockName = (
  appointment: CalendarAppointment,
  timeZone: string,
  record?: PatientRecord,
) =>
  [
    "Appointment",
    whenOf(appointment, timeZone),
    patientNameOf(appointment, record),
    actsOf(appointment),
    CALENDAR_STATUS_LABELS[appointment.status],
  ].join(", ");

/** At most this many patients are offered per search in the create dialog. */
export const PATIENT_SEARCH_LIMIT = 10;

/** The existing "Schedule New Appointment" form of a patient, its start given. */
export const newAppointmentPath = (patient: PatientRecord, startsAt: number) =>
  `/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments/add?startsAt=${encodeURIComponent(
    new Date(startsAt).toISOString(),
  )}`;

/** The existing edit form of an appointment the practice entered. */
export const editAppointmentPath = (
  record: PatientRecord,
  appointment: CalendarAppointment,
) =>
  `/patients/${record._id}/medical-histories/${appointment.medicalHistoryId}/appointments/edit/${appointment._id}`;

/** The patient record (its appointments page). */
export const patientRecordPath = (record: PatientRecord) =>
  `/patients/${record._id}/medical-histories`;
