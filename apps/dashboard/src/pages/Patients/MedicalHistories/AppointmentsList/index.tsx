import { Link } from "react-router";

import { HistoryAppointmentJson } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_SOURCE } from "@nizar-repo/medical-histories-types/enums";
import {
  AppointmentStatusBadge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  ControlledDataTable,
  countLabel,
  type DataTableColumn,
  formatDate,
  formatDateTime,
  formatDateWithWeekday,
  formatPrice,
  formatTime,
  Notice,
  PageHeader,
  PaymentStatusBadge,
  TableActions,
  TablePrimary,
  TableSecondary,
  TableStack,
  useIsPhone,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import { usePageCrumb } from "components/Layout/pageCrumb";
import SEOHelmet from "components/SEO";

import { WRITE_MEDICAL_HISTORIES, WRITE_PATIENTS } from "helpers/clinicAccess";

import useAppointmentsList, {
  ARCHIVED_PATIENT_NOTICE,
} from "./useAppointmentsList";
import { PhoneBackLink } from "../../Forms/FormPage";

type Appointment = HistoryAppointmentJson;
type AppointmentAct = Appointment["acts"][number];

/** "Tue 5 Mar 2030, 10:30": how a row's appointment is named. */
const appointmentLabel = (startsAt: string) => formatDateTime(startsAt);

/** "11:00 to 11:30". */
const timeRange = (row: Appointment) =>
  `${formatTime(row.startsAt)} to ${formatTime(row.endsAt)}`;

const isOnline = (row: Appointment) => row.source === APPOINTMENT_SOURCE.ONLINE;

/** "Check-up and cleaning · 40 DT": the name and price the act was put on the appointment with. */
const actLine = (act: AppointmentAct) =>
  [act.name ?? "Act no longer available", typeof act.price === "number" ? formatPrice(act.price) : null]
    .filter(Boolean)
    .join(" · ");

/** The acts of a row in the table: one line each, the teeth under it. */
const ActsCell = ({ row }: { row: Appointment }) => (
  <TableStack>
    {row.acts.map((act, index) => (
      <span key={`${act.id}-${index}`} className="block">
        <TablePrimary>{actLine(act)}</TablePrimary>
        {act.teeth && <TableSecondary>Tooth {act.teeth}</TableSecondary>}
      </span>
    ))}
  </TableStack>
);

/** The acts of a phone card: the name, then the price and the teeth. */
const ActsRows = ({ row }: { row: Appointment }) => (
  <>
    {row.acts.map((act, index) => (
      <span key={`${act.id}-${index}`} className="block">
        <span className="block">{act.name ?? "Act no longer available"}</span>
        <span className="block">
          {[
            typeof act.price === "number" ? formatPrice(act.price) : null,
            act.teeth ? `Tooth ${act.teeth}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    ))}
  </>
);

/**
 * One patient's appointments (boards f09-01 to f09-07): the page header
 * with "New appointment", the archived and linked notices, the refused
 * delete of a live online booking (proposal P30), the table, and on a
 * phone a card per appointment.
 */
const AppointmentsList = () => {
  const {
    medicalHistory,
    query,
    setQuery,
    patient,
    deleteAppointment,
    isDeleteLoading,
    deletingId,
    refusedDelete,
    unlinkAccount,
    isUnlinking,
    restorePatient,
    isRestoring,
  } = useAppointmentsList();
  const { can } = useAccess();
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";
  const noticeSize = phone ? "lg" : "sm";
  const link = medicalHistory?.link ?? null;
  usePageCrumb(patient.fullName);

  const base = `/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments`;
  const editPath = (row: Appointment) => `${base}/edit/${row._id}`;

  const deleteButton = (row: Appointment, buttonSize: "sm" | "lg") => (
    <Button
      type="button"
      variant="destructive-quiet"
      size={buttonSize}
      disabled={isDeleteLoading && deletingId !== row._id}
      loading={deletingId === row._id}
      loadingLabel="Deleting..."
      onClick={() => deleteAppointment(row._id, appointmentLabel(row.startsAt))}
    >
      Delete
    </Button>
  );

  const columns: DataTableColumn<Appointment>[] = [
    {
      title: "Appointment date",
      selector: "startsAt",
      sortable: true,
      rowHeader: true,
      width: "date",
      nowrap: true,
      cell: (row) => (
        <>
          <TablePrimary bold>{formatDateWithWeekday(row.startsAt)}</TablePrimary>
          <TableSecondary>
            {timeRange(row)}
            {isOnline(row) ? " · Online booking" : ""}
          </TableSecondary>
        </>
      ),
    },
    {
      title: "Medical acts",
      cell: (row) => <ActsCell row={row} />,
    },
    {
      title: "Status",
      nowrap: true,
      cell: (row) => (
        <AppointmentStatusBadge status={row.status} cancelledBy={row.cancelledBy} />
      ),
    },
    {
      title: "Payment status",
      nowrap: true,
      cell: (row) => <PaymentStatusBadge status={row.paymentStatus} />,
    },
    {
      title: "Actions",
      actions: true,
      cell: (row) => (
        <TableActions>
          <ButtonLink as={Link} to={editPath(row)} variant="quiet" size="sm">
            Edit
          </ButtonLink>
          {deleteButton(row, "sm")}
        </TableActions>
      ),
    },
  ];

  /** The phone form of a row (board f09-01-p). */
  const renderCard = (row: Appointment) => (
    <li>
      <Card as="article" padding="none" round aria-labelledby={`appointment-${row._id}`}>
        <CardHeader
          title={formatDateWithWeekday(row.startsAt)}
          titleId={`appointment-${row._id}`}
          badge={<AppointmentStatusBadge status={row.status} cancelledBy={row.cancelledBy} />}
        />
        <CardBody>
          <CardRow term="Time">
            <span className="block">{timeRange(row)}</span>
            {isOnline(row) && <span className="block">Online booking</span>}
          </CardRow>
          <CardRow term="Medical acts">
            <ActsRows row={row} />
          </CardRow>
          <CardRow term="Payment">
            <PaymentStatusBadge status={row.paymentStatus} />
          </CardRow>
        </CardBody>
        <CardFooter className="flex-wrap">
          <ButtonLink as={Link} to={editPath(row)} variant="secondary" size="lg">
            Edit
          </ButtonLink>
          {deleteButton(row, "lg")}
        </CardFooter>
      </Card>
    </li>
  );

  return (
    <>
      <SEOHelmet
        description="Patient appointment history and medical procedure tracking system."
        title="Appointments"
      />
      <PhoneBackLink label="Patients" href="/patients" />

      <PageHeader
        icon="calendar"
        title="Appointments"
        count={`${patient.fullName} · ${countLabel(medicalHistory?.totalCount ?? 0, "appointment")}`}
        actions={
          <ButtonLink as={Link} to={`${base}/add`} icon="plus" size={size} full={phone}>
            New appointment
          </ButtonLink>
        }
      />

      {refusedDelete && (
        <Notice
          tone="warning"
          role="alert"
          title={`The appointment of ${refusedDelete.label} was not deleted`}
          actions={
            <ButtonLink as={Link} to="/online-bookings" variant="secondary" size={noticeSize}>
              Open Online bookings
            </ButtonLink>
          }
          stacked
        >
          {refusedDelete.message}
        </Notice>
      )}

      {patient.archived && (
        <Notice
          role="status"
          aria-label="Archived patient"
          tone="warning"
          title="Archived patient"
          stacked
          actions={
            can(WRITE_PATIENTS) && (
              <Button
                type="button"
                variant="secondary"
                size={noticeSize}
                loading={isRestoring}
                loadingLabel="Restoring..."
                onClick={restorePatient}
              >
                Restore
              </Button>
            )
          }
        >
          {ARCHIVED_PATIENT_NOTICE}
        </Notice>
      )}

      {link && (
        <Notice
          role="status"
          tone="info"
          title="Linked to an online account"
          stacked
          actions={
            can(WRITE_MEDICAL_HISTORIES) && (
              <Button
                type="button"
                variant="secondary"
                size={noticeSize}
                loading={isUnlinking}
                loadingLabel="Unlinking..."
                onClick={unlinkAccount}
              >
                Unlink
              </Button>
            )
          }
        >
          {`Account: ${link.accountEmail ?? "unknown"}`}
          {link.linkedByEmail ? ` · linked by ${link.linkedByEmail}` : ""}
          {` on ${formatDate(link.linkedAt)}. `}
          The account sees this record&apos;s appointments (never your notes),
          and its new online bookings come into this record.
        </Notice>
      )}

      <ControlledDataTable<Appointment>
        title={`Appointments of ${patient.fullName}`}
        showSearch={false}
        columns={columns}
        keyExtractor={(item) => item._id}
        renderCard={renderCard}
        cardListLabel={`Appointments of ${patient.fullName}`}
        itemNoun={["appointment", "appointments"]}
        emptyIcon="calendar"
        emptyStateMessage="No appointments for this patient yet."
        data={medicalHistory}
        isLoading={false}
        query={query}
        setQuery={setQuery}
      />
    </>
  );
};

export default AppointmentsList;
