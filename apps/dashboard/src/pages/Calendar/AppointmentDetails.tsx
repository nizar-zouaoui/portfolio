import React from "react";
import { Link } from "react-router";

import { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_SOURCE } from "@nizar-repo/medical-histories-types/enums";
import { AppointmentStatusBadge } from "@nizar-repo/ui";

import CalendarDialog from "./CalendarDialog";
import {
  actsOf,
  editAppointmentPath,
  patientNameOf,
  PatientRecord,
  patientRecordPath,
  whenOf,
} from "./calendarText";
import { localDateOf } from "./calendarTime";

const linkClass =
  "inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-sm font-medium border-2 border-primary-500 text-primary-600 hover:bg-primary-50 dark:border-primary-400 dark:text-primary-300 dark:hover:bg-primary-900 focus:outline-hidden focus:ring-2 focus:ring-primary-500";

/**
 * The details of one appointment, as far as the practice may see them, and
 * links to the pages that already act on it: the edit form and the patient
 * record for an appointment the practice entered, the Online bookings page
 * (and the patient record, when it is in one) for an online booking. Nothing
 * here changes the appointment.
 */
const AppointmentDetails = ({
  appointment,
  timeZone,
  record,
  recordsLoading,
  canEdit,
  onClose,
}: {
  appointment: CalendarAppointment;
  timeZone: string;
  record?: PatientRecord;
  recordsLoading: boolean;
  canEdit: boolean;
  onClose: () => void;
}) => {
  const online = appointment.source === APPOINTMENT_SOURCE.ONLINE;
  const year = localDateOf(
    new Date(appointment.startsAt).getTime(),
    timeZone,
  ).slice(0, 4);
  const rows: [string, React.ReactNode][] = [
    ["When", `${whenOf(appointment, timeZone)} ${year}`],
    [
      "Status",
      <AppointmentStatusBadge key="status" status={appointment.status} />,
    ],
    [
      "Patient",
      patientNameOf(appointment, record) +
        (record?.archived ? " (archived)" : ""),
    ],
    ["Acts", actsOf(appointment)],
    [
      "Made",
      online ? "Booked online by the patient" : "Entered by the practice",
    ],
  ];
  if (online) rows.push(["Patient's note", appointment.patientNote ?? "None"]);

  return (
    <CalendarDialog title="Appointment" onClose={onClose}>
      <dl className="space-y-2">
        {rows.map(([term, value]) => (
          <div key={term} className="grid grid-cols-[7rem_1fr] gap-2">
            <dt className="text-sm text-gray-500 dark:text-gray-400">{term}</dt>
            <dd className="whitespace-pre-line break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Times in {timeZone}.
      </p>
      <div className="flex flex-wrap gap-2">
        {online && (
          <Link to="/online-bookings" className={linkClass}>
            Open in Online bookings
          </Link>
        )}
        {!online && record && canEdit && appointment.medicalHistoryId && (
          <Link
            to={editAppointmentPath(record, appointment)}
            className={linkClass}
          >
            Edit appointment
          </Link>
        )}
        {record && (
          <Link to={patientRecordPath(record)} className={linkClass}>
            Patient record
          </Link>
        )}
      </div>
      {!online && !record && !recordsLoading && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          The patient record could not be found.
        </p>
      )}
    </CalendarDialog>
  );
};

export default AppointmentDetails;
