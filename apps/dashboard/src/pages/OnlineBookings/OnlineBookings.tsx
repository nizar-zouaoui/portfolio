import { useState } from "react";
import { Link } from "react-router";

import { PracticeOnlineAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import {
  AppointmentStatusBadge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  countLabel,
  EmptyState,
  Field,
  formatDateWithWeekday,
  formatTime,
  LoaderInline,
  Notice,
  PageHeader,
  PatientList,
  SelectField,
  showingLabel,
  Skeleton,
  Table,
  TableActions,
  TableCard,
  TableCell,
  TableCount,
  TableFooterBar,
  TableHead,
  TableHeadCell,
  TableLine,
  TableLoading,
  TablePager,
  TablePrimary,
  TableRow,
  TableScroll,
  TableSecondary,
  TableStack,
  TableText,
  useConfirm,
  useIsPhone,
} from "@nizar-repo/ui";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import Api from "sdks";

import { onlineBookingsQuery } from "components/Layout/useWaitingBookings";
import SEOHelmet from "components/SEO";

import {
  READ_ALL_PATIENTS,
  READ_AVAILABILITY,
  WRITE_APPOINTMENTS,
  WRITE_MEDICAL_HISTORIES,
  WRITE_PATIENTS,
} from "helpers/clinicAccess";

import {
  bookingLength,
  formatBirthDate,
  formatBookingTime,
  STATUS_FILTERS,
  telHref,
} from "./bookingFormat";
import LinkPatientPanel from "./LinkPatientPanel";
import { TRY_AGAIN_LATER } from "../Acts/actErrors";

export const NOT_IN_RECORD = "Not in a patient record yet";

const NOUN = ["booking", "bookings"] as const;

const actNames = (row: PracticeOnlineAppointment) =>
  row.acts
    .map((act) => act.name)
    .filter(Boolean)
    .join(", ") || "No act";

type Record = { _id: string; fullName: string; archived?: boolean };

/** "Patient record: {link}", "In a patient record" or "Not in a patient record yet". */
const RecordLine = ({
  row,
  record,
  phone,
}: {
  row: PracticeOnlineAppointment;
  record?: Record;
  phone: boolean;
}) => {
  if (!row.medicalHistoryId) return <>{NOT_IN_RECORD}</>;
  return (
    <>
      {record ? (
        <>
          Patient record:{" "}
          <Link
            to={`/patients/${record._id}/medical-histories`}
            className={
              phone
                ? "dn-link inline-flex min-h-target-min items-center font-semibold"
                : "dn-link font-semibold"
            }
          >
            {record.fullName}
          </Link>
          {record.archived && " (archived)"}
        </>
      ) : (
        "In a patient record"
      )}
      {!row.linked && (
        <span className="block">The account is not linked to it.</span>
      )}
    </>
  );
};

/** Three placeholder cards under the loading line (phone). */
const SkeletonCards = () => (
  <>
    <LoaderInline>Loading data...</LoaderInline>
    <div className="flex flex-col gap-4">
      {[0, 1, 2].map((index) => (
        <Card
          key={index}
          round
          aria-hidden="true"
          className="flex flex-col gap-3"
        >
          <Skeleton variant="text" className="w-3/5" />
          <Skeleton variant="text" className="w-11/12" />
          <Skeleton variant="text" className="w-2/5" />
        </Card>
      ))}
    </div>
  </>
);

/**
 * The practice's online bookings, upcoming first: time (in the practice's
 * time zone when the account may read the booking settings), reason, the
 * patient's name, birth date and phone from the booking, the patient's note
 * and the status; a status filter; Cancel (with a confirmation) for an
 * account that may change appointments. A table on a desktop, one card per
 * booking on a phone.
 *
 * Patient records: a booking in a patient record shows that patient's name
 * with a link to its appointments page; a booking whose account is not
 * linked offers "Link to a patient" (possible matches, a search, or a new
 * patient from the booking; see LinkPatientPanel).
 */
const OnlineBookings = () => {
  const phone = useIsPhone();
  const { can } = useAccess();
  const canCancel = can(WRITE_APPOINTMENTS);
  const canReadPatients = can(READ_ALL_PATIENTS);
  const canLink =
    canReadPatients && can(WRITE_MEDICAL_HISTORIES) && can(WRITE_APPOINTMENTS);
  const canCreatePatient = can(WRITE_PATIENTS);
  const [linking, setLinking] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const confirm = useConfirm();
  const [status, setStatus] = useState<"" | APPOINTMENT_STATUS>("");
  const [page, setPage] = useState(1);

  const { data: settings } = useQuery({
    queryKey: ["booking-settings"],
    queryFn: () => Api.medicalHistoriesSDK.getBookingSettings(),
    enabled: can(READ_AVAILABILITY),
    refetchOnWindowFocus: false,
  });
  const timezone = settings?.timezone;

  const { data, isPending, isError, refetch, isRefetching } = useQuery({
    ...onlineBookingsQuery(status, page),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  // The patient records the bookings of this page are in (one call).
  const recordIds = [
    ...new Set(
      (data?.items ?? [])
        .map((row) => row.medicalHistoryId)
        .filter((id): id is string => !!id),
    ),
  ];
  const { data: records } = useQuery({
    queryKey: ["online-booking-records", recordIds.join(",")],
    queryFn: () =>
      Api.patientsSDK.getPatientData({
        query: { medicalHistoryIds: recordIds.join(","), limit: 100 },
      }),
    enabled: canReadPatients && recordIds.length > 0,
    refetchOnWindowFocus: false,
  });
  const recordOf = (medicalHistoryId?: string) =>
    medicalHistoryId
      ? records?.items.find(
          (patient) => patient.medicalHistoryId === medicalHistoryId,
        )
      : undefined;

  const { mutate: cancel, isPending: cancelling } = useMutation({
    mutationFn: (id: string) =>
      Api.medicalHistoriesSDK.updateAppointmentData({
        params: { id },
        body: { status: APPOINTMENT_STATUS.CANCELLED },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["online-bookings"] });
      toast({ type: "success", message: "Appointment cancelled" });
    },
    // Proposal: plain words, kept until closed.
    onError: () => {
      toast({
        type: "error",
        message: "The appointment could not be cancelled",
        text: TRY_AGAIN_LATER,
        persistent: true,
      });
    },
  });

  const linkingRow = data?.items.find((row) => row._id === linking);

  const confirmCancel = async (row: PracticeOnlineAppointment) => {
    const who = row.patientSnapshot?.fullName ?? "this patient";
    if (
      await confirm({
        title: "Cancel this appointment?",
        message: `Cancel the appointment of ${who} on ${formatBookingTime(row.startsAt, timezone)}?`,
        confirmLabel: "Cancel appointment",
        cancelLabel: "Keep it",
        destructive: true,
      })
    )
      cancel(row._id);
  };

  const rowActions = (row: PracticeOnlineAppointment) => {
    const patient = row.patientSnapshot;
    const name = patient?.fullName ?? "the patient";
    const booked = row.status === APPOINTMENT_STATUS.BOOKED;
    return (
      <>
        {canLink && !row.linked && patient && booked && (
          <Button
            type="button"
            variant={phone ? "secondary" : "quiet"}
            size={phone ? "lg" : "sm"}
            full={phone}
            aria-label={`Link ${patient.fullName} to a patient`}
            onClick={() => setLinking(row._id)}
          >
            Link to a patient
          </Button>
        )}
        {canCancel && booked && (
          <Button
            type="button"
            variant={phone ? "destructive-outline" : "destructive-quiet"}
            size={phone ? "lg" : "sm"}
            full={phone}
            disabled={cancelling}
            aria-label={`Cancel the appointment of ${name}`}
            onClick={() => void confirmCancel(row)}
          >
            Cancel
          </Button>
        )}
      </>
    );
  };

  const total = data?.totalCount ?? 0;
  const count =
    isPending || isError
      ? undefined
      : `${countLabel(total, "booking")}${timezone ? ` · times in ${timezone}` : ""}`;
  const items = data?.items ?? [];
  const summary = data ? showingLabel(items.length, total, NOUN) : "";
  const pager = data && data.totalPages > 1 && (
    <TablePager
      page={page}
      currentPage={data.currentPage}
      totalPages={data.totalPages}
      hasPreviousPage={data.hasPreviousPage}
      hasNextPage={data.hasNextPage}
      handlePageChange={setPage}
      summary={summary}
    />
  );
  const empty = (
    <EmptyState compact icon="calendar">
      {status
        ? "No online bookings with this status."
        : "No online bookings yet."}
    </EmptyState>
  );

  const head = (
    <TableHead>
      <TableHeadCell>Time</TableHeadCell>
      <TableHeadCell>Reason</TableHeadCell>
      <TableHeadCell>Patient</TableHeadCell>
      <TableHeadCell>Note</TableHeadCell>
      <TableHeadCell>Status</TableHeadCell>
      <TableHeadCell actions>
        <span className="dn-sr-only">Actions</span>
      </TableHeadCell>
    </TableHead>
  );

  let content: React.ReactNode;
  if (isError) {
    content = (
      <Notice
        tone="error"
        role="alert"
        title="The online bookings could not be loaded."
        actions={
          <Button
            type="button"
            variant="secondary"
            size={phone ? "lg" : "sm"}
            loading={isRefetching}
            loadingLabel="Trying again..."
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        }
      />
    );
  } else if (isPending) {
    content = phone ? (
      <SkeletonCards />
    ) : (
      <TableCard>
        <TableScroll label="Loading online bookings">
          <Table caption="Online bookings">{head}</Table>
        </TableScroll>
        <TableLoading />
      </TableCard>
    );
  } else if (items.length === 0) {
    content = phone ? (
      <Card>{empty}</Card>
    ) : (
      <TableCard>
        <TableScroll label="No online bookings">
          <Table caption="Online bookings">{head}</Table>
        </TableScroll>
        {empty}
      </TableCard>
    );
  } else if (phone) {
    content = (
      <>
        <PatientList aria-label="Online bookings">
          {items.map((row) => {
            const patient = row.patientSnapshot;
            const titleId = `booking-${row._id}`;
            const actions = rowActions(row);
            const hasActions =
              row.status === APPOINTMENT_STATUS.BOOKED &&
              (canCancel || (canLink && !row.linked && !!patient));
            return (
              <li key={row._id}>
                <Card
                  as="article"
                  padding="none"
                  round
                  aria-labelledby={titleId}
                >
                  <CardHeader
                    title={formatBookingTime(row.startsAt, timezone)}
                    titleId={titleId}
                    headingLevel={3}
                    badge={
                      <AppointmentStatusBadge
                        status={row.status}
                        cancelledBy={row.cancelledBy}
                      />
                    }
                  />
                  <CardBody>
                    <CardRow term="Reason">
                      {actNames(row)}
                      <br />
                      <span className="text-text-muted">
                        {bookingLength(row.startsAt, row.endsAt)}
                      </span>
                    </CardRow>
                    <CardRow term="Patient">
                      {patient ? (
                        <>
                          <strong>{patient.fullName}</strong>
                          <br />
                          Born {formatBirthDate(patient.birthDate)}
                          <br />
                          <a
                            href={telHref(patient.phoneNumber)}
                            className="dn-link inline-flex min-h-target-min items-center"
                          >
                            {patient.phoneNumber}
                          </a>
                          <br />
                        </>
                      ) : null}
                      <span className="text-text-muted">
                        <RecordLine
                          row={row}
                          record={recordOf(row.medicalHistoryId)}
                          phone
                        />
                      </span>
                    </CardRow>
                    <CardRow term="Note">
                      {row.patientNote ? (
                        <span className="whitespace-pre-line">
                          {row.patientNote}
                        </span>
                      ) : (
                        <span className="text-text-muted">No note</span>
                      )}
                    </CardRow>
                  </CardBody>
                  {hasActions && (
                    <CardFooter className="flex-col flex-wrap items-stretch">
                      {actions}
                    </CardFooter>
                  )}
                </Card>
              </li>
            );
          })}
        </PatientList>
        {pager ? (
          <nav aria-label="Pages">{pager}</nav>
        ) : (
          <p className="text-small text-center text-text-muted">{summary}</p>
        )}
      </>
    );
  } else {
    content = (
      <TableCard>
        <TableScroll label="Online bookings table, scrolls sideways">
          <Table caption="Online bookings">
            {head}
            <tbody>
              {items.map((row) => {
                const patient = row.patientSnapshot;
                return (
                  <TableRow key={row._id}>
                    <TableCell rowHeader nowrap>
                      <TablePrimary bold>
                        {formatDateWithWeekday(row.startsAt, timezone)}
                      </TablePrimary>
                      <TableSecondary>
                        {formatTime(row.startsAt, timezone)}
                      </TableSecondary>
                    </TableCell>
                    <TableCell>
                      <TablePrimary>{actNames(row)}</TablePrimary>
                      <TableSecondary className="whitespace-nowrap">
                        {bookingLength(row.startsAt, row.endsAt)}
                      </TableSecondary>
                    </TableCell>
                    <TableCell>
                      <TableStack>
                        {patient && (
                          <>
                            <TablePrimary bold>{patient.fullName}</TablePrimary>
                            <TableSecondary className="whitespace-nowrap">
                              Born {formatBirthDate(patient.birthDate)}
                            </TableSecondary>
                            <TableLine icon="phone" sub className="whitespace-nowrap">
                              <a
                                href={telHref(patient.phoneNumber)}
                                className="dn-link"
                              >
                                {patient.phoneNumber}
                              </a>
                            </TableLine>
                          </>
                        )}
                        <TableSecondary>
                          <RecordLine
                            row={row}
                            record={recordOf(row.medicalHistoryId)}
                            phone={false}
                          />
                        </TableSecondary>
                      </TableStack>
                    </TableCell>
                    <TableCell>
                      <TableText className="whitespace-pre-line">
                        {row.patientNote || (
                          <TableSecondary>No note</TableSecondary>
                        )}
                      </TableText>
                    </TableCell>
                    <TableCell nowrap>
                      <AppointmentStatusBadge
                        status={row.status}
                        cancelledBy={row.cancelledBy}
                      />
                    </TableCell>
                    {/* Not nowrap: with six columns the two actions stack on a
                        narrower desktop, so the table never outgrows its card. */}
                    <TableCell actions>
                      <TableActions>{rowActions(row)}</TableActions>
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </Table>
        </TableScroll>
        <TableFooterBar>
          {pager || <TableCount>{summary}</TableCount>}
        </TableFooterBar>
      </TableCard>
    );
  }

  return (
    <>
      <SEOHelmet
        description="Appointments patients booked online"
        title="Online bookings"
      />
      <PageHeader
        icon="calendar-check"
        title="Online bookings"
        count={count}
      />
      <div className="desktop:max-w-[calc(var(--space-96)*2)]">
        <Field id="online-bookings-status" label="Status">
          <SelectField
            id="online-bookings-status"
            size={phone ? "lg" : "md"}
            value={status}
            onChange={(event) => {
              const next = STATUS_FILTERS.find(
                (filter) => filter.value === event.target.value,
              );
              setStatus(next ? next.value : "");
              setPage(1);
            }}
          >
            {STATUS_FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </SelectField>
        </Field>
      </div>

      {content}

      {linkingRow?.patientSnapshot && (
        <LinkPatientPanel
          booking={{
            ...linkingRow,
            patientSnapshot: linkingRow.patientSnapshot,
          }}
          canCreatePatient={canCreatePatient}
          onClose={() => setLinking(null)}
        />
      )}
    </>
  );
};

export default OnlineBookings;
