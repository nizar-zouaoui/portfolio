import { Link } from "react-router";

import { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import {
  AppointmentStatusBadge,
  Button,
  ButtonLink,
  Dialog,
  DialogItem,
  DialogTerms,
  useIsPhone,
} from "@nizar-repo/ui";

import {
  actsOf,
  editAppointmentPath,
  isOnline,
  longWhenOf,
  patientNameOf,
  PatientRecord,
  patientRecordPath,
} from "./calendarText";

/**
 * The details of one appointment, as far as the practice may see them, and
 * links to the pages that already act on it: Online bookings for an online
 * booking; the patient record and the edit form for an appointment the
 * practice entered. Nothing here changes the appointment.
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
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";
  const online = isOnline(appointment);
  const canOpenEdit = !online && !!record && canEdit && !!appointment.medicalHistoryId;

  return (
    <Dialog
      title="Appointment"
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" size={size} full={phone} onClick={onClose}>
            Close
          </Button>
          {online && (
            <ButtonLink as={Link} to="/online-bookings" size={size} full={phone}>
              Open in Online bookings
            </ButtonLink>
          )}
          {!online && record && (
            <ButtonLink
              as={Link}
              to={patientRecordPath(record)}
              variant={canOpenEdit ? "secondary" : "primary"}
              size={size}
              full={phone}
            >
              Patient record
            </ButtonLink>
          )}
          {canOpenEdit && record && (
            <ButtonLink as={Link} to={editAppointmentPath(record, appointment)} size={size} full={phone}>
              Edit appointment
            </ButtonLink>
          )}
        </>
      }
    >
      <DialogTerms>
        <DialogItem term="When" wide>
          {longWhenOf(appointment, timeZone)}
        </DialogItem>
        <DialogItem term="Status">
          <AppointmentStatusBadge status={appointment.status} />
        </DialogItem>
        <DialogItem term="Patient">
          {patientNameOf(appointment, record)}
          {record?.archived && " (archived)"}
        </DialogItem>
        <DialogItem term="Acts">{actsOf(appointment)}</DialogItem>
        <DialogItem term="Made">
          {online ? "Booked online by the patient" : "Entered by the practice"}
        </DialogItem>
        {online && (
          <DialogItem term="Patient's note" wide>
            <span className="whitespace-pre-line">{appointment.patientNote ?? "None"}</span>
          </DialogItem>
        )}
      </DialogTerms>
      <p className="text-small mt-4 text-text-muted">Times in {timeZone}.</p>
      {!online && !record && !recordsLoading && (
        <p className="text-small text-text-muted">The patient record could not be found.</p>
      )}
    </Dialog>
  );
};

export default AppointmentDetails;
