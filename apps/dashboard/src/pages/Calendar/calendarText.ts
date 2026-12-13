/**
 * The words of the Calendar page: what a block says, its accessible name,
 * and the paths its links and the create flow lead to.
 */
import { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import {
  APPOINTMENT_STATUS_LABELS,
  formatDateTime,
  formatDateWithWeekday,
  formatTime,
} from "@nizar-repo/ui";

import { localDateOf, shortDay, timeOf } from "./calendarTime";

/** How each status reads (shown as words, never by colour alone). */
export const CALENDAR_STATUS_LABELS: Record<APPOINTMENT_STATUS, string> =
  APPOINTMENT_STATUS_LABELS;

/** The status part of a block's class (`dn-calendar__event--noshow`). */
export const STATUS_CLASS: Record<
  APPOINTMENT_STATUS,
  "booked" | "completed" | "noshow" | "cancelled"
> = {
  [APPOINTMENT_STATUS.BOOKED]: "booked",
  [APPOINTMENT_STATUS.COMPLETED]: "completed",
  [APPOINTMENT_STATUS.NO_SHOW]: "noshow",
  [APPOINTMENT_STATUS.CANCELLED]: "cancelled",
};

/** Whether the patient booked it online (the block's calendar-check mark). */
export const isOnline = (appointment: CalendarAppointment) =>
  appointment.source === APPOINTMENT_SOURCE.ONLINE;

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

/** "Tue 2 Dec, 09:00 to 09:30" in `timeZone` (the end's day too when it is another). */
export const whenOf = (appointment: CalendarAppointment, timeZone: string) => {
  const start = new Date(appointment.startsAt).getTime();
  const end = new Date(appointment.endsAt).getTime();
  const startDate = localDateOf(start, timeZone);
  const endDate = localDateOf(end, timeZone);
  const endText =
    endDate === startDate
      ? timeOf(end, timeZone)
      : `${shortDay(endDate)}, ${timeOf(end, timeZone)}`;
  return `${shortDay(startDate)}, ${timeOf(start, timeZone)} to ${endText}`;
};

/** "Thu 17 Dec 2026, 09:00 to 09:30" (the Appointment dialog's When). */
export const longWhenOf = (
  appointment: CalendarAppointment,
  timeZone: string,
) => {
  const start = new Date(appointment.startsAt).getTime();
  const end = new Date(appointment.endsAt).getTime();
  const sameDay = localDateOf(start, timeZone) === localDateOf(end, timeZone);
  return `${formatDateTime(start, timeZone)} to ${
    sameDay ? formatTime(end, timeZone) : formatDateTime(end, timeZone)
  }`;
};

/** "Thu 17 Dec 2026 at 11:00" (the New appointment dialog's start). */
export const startText = (startsAt: number, timeZone: string) =>
  `${formatDateWithWeekday(startsAt, timeZone)} at ${formatTime(startsAt, timeZone)}`;

/**
 * The accessible name and title of an appointment's block: "Tue 2 Dec,
 * 09:00 to 09:30, Leila Mansouri, Check-up, Booked" (+ ", booked online").
 */
export const blockName = (
  appointment: CalendarAppointment,
  timeZone: string,
  record?: PatientRecord,
) =>
  [
    whenOf(appointment, timeZone),
    patientNameOf(appointment, record),
    actsOf(appointment),
    CALENDAR_STATUS_LABELS[appointment.status],
    ...(isOnline(appointment) ? ["booked online"] : []),
  ].join(", ");

/** At most this many patients are offered per search in the create dialog. */
export const PATIENT_SEARCH_LIMIT = 10;

/** The existing "New appointment" form of a patient, its start given. */
export const newAppointmentPath = (patient: PatientRecord, startsAt: number) =>
  `/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments/add?startsAt=${encodeURIComponent(
    new Date(startsAt).toISOString(),
  )}`;

/**
 * The form for a new patient, opened from the calendar (proposal P41): it
 * keeps the chosen start, and after saving the appointment form opens with it.
 */
export const addPatientPath = (startsAt: number) =>
  `/patients/add?startsAt=${encodeURIComponent(new Date(startsAt).toISOString())}`;

/** The existing edit form of an appointment the practice entered. */
export const editAppointmentPath = (
  record: PatientRecord,
  appointment: CalendarAppointment,
) =>
  `/patients/${record._id}/medical-histories/${appointment.medicalHistoryId}/appointments/edit/${appointment._id}`;

/** The patient record (its appointments page). */
export const patientRecordPath = (record: PatientRecord) =>
  `/patients/${record._id}/medical-histories`;
