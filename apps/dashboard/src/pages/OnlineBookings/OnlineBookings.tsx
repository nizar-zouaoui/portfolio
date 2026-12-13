import { Fragment, useState } from "react";
import { Link } from "react-router";

import { PracticeOnlineAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import {
  AppointmentStatusBadge,
  Button,
  countLabel,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  SelectField,
  TablePager,
  useConfirm,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import Api from "sdks";

import { SectionIcon } from "components/Layout/sectionIcons";
import SEOHelmet from "components/SEO";

import {
  READ_ALL_PATIENTS,
  READ_AVAILABILITY,
  WRITE_APPOINTMENTS,
  WRITE_MEDICAL_HISTORIES,
  WRITE_PATIENTS,
} from "helpers/clinicAccess";
import generateApiMessage from "helpers/generateApiMessage";

import {
  formatBirthDate,
  formatBookingTime,
  ONLINE_BOOKINGS_PAGE_SIZE,
  STATUS_FILTERS,
  telHref,
} from "./bookingFormat";
import LinkPatientPanel from "./LinkPatientPanel";

export const NOT_IN_RECORD = "Not in a patient record yet";

/**
 * The practice's online bookings, upcoming first: time (in the practice's
 * time zone when the account may read the booking settings), reason, the
 * patient's name, birth date and phone from the booking, the patient's note
 * and the status; a status filter; Cancel (with a confirmation) for an
 * account that may change appointments.
 *
 * Patient records (build step 6a): a booking in a patient record shows that
 * patient's name with a link to its appointments page; a booking whose
 * account is not linked offers "Link to a patient" (possible matches, a
 * search, or a new patient from the booking; see LinkPatientPanel).
 */
const OnlineBookings = () => {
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

  const { data, isPending, isError } = useQuery({
    queryKey: ["online-bookings", status, page],
    queryFn: () =>
      Api.medicalHistoriesSDK.getOnlineAppointments({
        query: {
          page,
          limit: ONLINE_BOOKINGS_PAGE_SIZE,
          ...(status && { status }),
        },
      }),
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
      toast({ type: "success", message: "Appointment cancelled", timer: 2000 });
    },
    onError: (error) => {
      toast({ type: "error", message: generateApiMessage(error), timer: 2000 });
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

  return (
    <div className="content-wide space-y-6">
      <SEOHelmet
        description="Appointments patients booked online"
        title="Online bookings - Dashboard"
      />
      <PageHeader
        icon={<SectionIcon.onlineBookings />}
        title="Online bookings"
        description={`${countLabel(data?.totalCount ?? 0, "booking")}${timezone ? ` · times in ${timezone}` : ""}`}
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Field id="online-bookings-status" label="Status" className="w-48">
          <SelectField
            id="online-bookings-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "" | APPOINTMENT_STATUS);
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

      {isError && (
        <Notice role="alert" tone="error">
          The online bookings could not be loaded.
        </Notice>
      )}
      {isPending && <p>Loading...</p>}
      {data && data.items.length === 0 && (
        <div className="table-card">
          <EmptyState icon={<Icons.Calendar size="lg" />}>
            No online bookings{status ? " with this status" : " yet"}.
          </EmptyState>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="cell-nowrap">Time</th>
                  <th>Reason</th>
                  <th>Patient</th>
                  <th>Note</th>
                  <th className="cell-nowrap">Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => {
                  const patient = row.patientSnapshot;
                  const record = recordOf(row.medicalHistoryId);
                  return (
                    <Fragment key={row._id}>
                      <tr>
                        <td className="cell-nowrap">
                          {formatBookingTime(row.startsAt, timezone)}
                        </td>
                        <td className="min-w-32">
                          {row.acts
                            .map((act) => act.name)
                            .filter(Boolean)
                            .join(", ") || "-"}
                        </td>
                        <td className="cell-text">
                          {patient ? (
                            <>
                              <div className="font-semibold">
                                {patient.fullName}
                              </div>
                              <div className="text-sm">
                                Born {formatBirthDate(patient.birthDate)}
                              </div>
                              <a
                                href={telHref(patient.phoneNumber)}
                                className="text-sm text-primary-600 dark:text-primary-300"
                              >
                                {patient.phoneNumber}
                              </a>
                            </>
                          ) : (
                            "-"
                          )}
                          <div className="mt-1 text-sm">
                            {!row.medicalHistoryId && (
                              <span className="text-warning-700 dark:text-warning-300">
                                {NOT_IN_RECORD}
                              </span>
                            )}
                            {row.medicalHistoryId && record && (
                              <>
                                Patient record:{" "}
                                <Link
                                  to={`/patients/${record._id}/medical-histories`}
                                  className="text-primary-600 dark:text-primary-300 font-medium"
                                >
                                  {record.fullName}
                                </Link>
                                {record.archived && " (archived)"}
                              </>
                            )}
                            {row.medicalHistoryId &&
                              !record &&
                              "In a patient record"}
                            {row.medicalHistoryId && !row.linked && (
                              <span className="block text-gray-500 dark:text-gray-400">
                                The account is not linked to it.
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="cell-muted min-w-40 whitespace-pre-line">
                          {row.patientNote || "-"}
                        </td>
                        <td className="cell-nowrap">
                          <AppointmentStatusBadge
                            status={row.status}
                            cancelledBy={row.cancelledBy}
                          />
                        </td>
                        <td className="cell-nowrap">
                          <div className="row-actions">
                            {canLink && !row.linked && patient && (
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={`Link ${patient.fullName} to a patient`}
                                onClick={() => setLinking(row._id)}
                              >
                                Link to a patient
                              </Button>
                            )}
                            {canCancel &&
                              row.status === APPOINTMENT_STATUS.BOOKED && (
                                <Button
                                  variant="error-outline"
                                  size="sm"
                                  disabled={cancelling}
                                  aria-label={`Cancel the appointment of ${patient?.fullName ?? "the patient"}`}
                                  onClick={() => confirmCancel(row)}
                                >
                                  Cancel
                                </Button>
                              )}
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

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

      {data && data.totalPages > 1 && (
        <nav aria-label="Pages">
          <TablePager
            nav={false}
            page={page}
            currentPage={data.currentPage}
            totalPages={data.totalPages}
            hasPreviousPage={data.hasPreviousPage}
            hasNextPage={data.hasNextPage}
            handlePageChange={setPage}
          />
        </nav>
      )}
    </div>
  );
};

export default OnlineBookings;
