import { Fragment, useState } from "react";
import { FaCalendarAlt } from "react-icons/fa";
import { Link } from "react-router";

import { PracticeOnlineAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { Button } from "@nizar-repo/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";
import Api from "sdks";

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
  STATUS_LABELS,
  telHref,
} from "./bookingFormat";
import LinkPatientPanel from "./LinkPatientPanel";

export const NOT_IN_RECORD = "Not in a patient record yet";

const CANCELLED_BY_LABELS = { PATIENT: "by the patient", PRACTICE: "by the practice" } as const;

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
  usePageHeaderInit({
    title: "Online bookings",
    description: "Appointments patients booked online.",
    icon: <FaCalendarAlt />,
  });
  const { can } = useAccess();
  const canCancel = can(WRITE_APPOINTMENTS);
  const canReadPatients = can(READ_ALL_PATIENTS);
  const canLink = canReadPatients && can(WRITE_MEDICAL_HISTORIES) && can(WRITE_APPOINTMENTS);
  const canCreatePatient = can(WRITE_PATIENTS);
  const [linking, setLinking] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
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
    ...new Set((data?.items ?? []).map((row) => row.medicalHistoryId).filter((id): id is string => !!id)),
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
      ? records?.items.find((patient) => patient.medicalHistoryId === medicalHistoryId)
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

  const confirmCancel = (row: PracticeOnlineAppointment) => {
    const who = row.patientSnapshot?.fullName ?? "this patient";
    if (window.confirm(`Cancel the appointment of ${who} on ${formatBookingTime(row.startsAt, timezone)}?`))
      cancel(row._id);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <SEOHelmet description="Appointments patients booked online" title="Online bookings - Dashboard" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Online bookings</h1>
          <p className="text-gray-600 dark:text-gray-400">
            {data?.totalCount ?? 0} bookings
            {timezone ? ` · times in ${timezone}` : ""}
          </p>
        </div>
        <label className="flex items-center gap-2 text-gray-800 dark:text-gray-200">
          Status
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "" | APPOINTMENT_STATUS);
              setPage(1);
            }}
            className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-zinc-800 px-3 py-2"
          >
            {STATUS_FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isError && (
        <p role="alert" className="text-error-600 dark:text-error-400">
          The online bookings could not be loaded.
        </p>
      )}
      {isPending && <p>Loading...</p>}
      {data && data.items.length === 0 && (
        <p className="text-gray-700 dark:text-gray-300">No online bookings{status ? " with this status" : " yet"}.</p>
      )}

      {data && data.items.length > 0 && (
        <div className="unified-card overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-sm text-gray-500 dark:text-gray-400">
                <th className="p-3">Time</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Patient</th>
                <th className="p-3">Note</th>
                <th className="p-3">Status</th>
                <th className="p-3">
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
                    <tr className="border-t border-neutral-200 dark:border-neutral-700 align-top">
                      <td className="p-3 text-gray-900 dark:text-white">{formatBookingTime(row.startsAt, timezone)}</td>
                      <td className="p-3 text-gray-900 dark:text-white">
                        {row.acts.map((act) => act.name).filter(Boolean).join(", ") || "-"}
                      </td>
                      <td className="p-3 text-gray-900 dark:text-white">
                        {patient ? (
                          <>
                            <div className="font-semibold">{patient.fullName}</div>
                            <div className="text-sm">Born {formatBirthDate(patient.birthDate)}</div>
                            <a href={telHref(patient.phoneNumber)} className="text-sm text-primary-600 dark:text-primary-400">
                              {patient.phoneNumber}
                            </a>
                          </>
                        ) : (
                          "-"
                        )}
                        <div className="mt-1 text-sm">
                          {!row.medicalHistoryId && (
                            <span className="text-warning-700 dark:text-warning-300">{NOT_IN_RECORD}</span>
                          )}
                          {row.medicalHistoryId && record && (
                            <>
                              Patient record:{" "}
                              <Link
                                to={`/patients/${record._id.toString()}/medical-histories`}
                                className="text-primary-600 dark:text-primary-400 font-medium"
                              >
                                {record.fullName}
                              </Link>
                              {record.archived && " (archived)"}
                            </>
                          )}
                          {row.medicalHistoryId && !record && "In a patient record"}
                          {row.medicalHistoryId && !row.linked && (
                            <span className="block text-gray-500">The account is not linked to it.</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-gray-700 dark:text-gray-300 whitespace-pre-line">{row.patientNote || "-"}</td>
                      <td className="p-3 text-gray-900 dark:text-white">
                        {STATUS_LABELS[row.status]}
                        {row.status === APPOINTMENT_STATUS.CANCELLED && row.cancelledBy && (
                          <span className="block text-xs text-gray-500">{CANCELLED_BY_LABELS[row.cancelledBy]}</span>
                        )}
                      </td>
                      <td className="p-3 space-y-2">
                        {canLink && !row.linked && patient && (
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={`Link ${patient.fullName} to a patient`}
                            onClick={() => setLinking(linking === row._id ? null : row._id)}
                          >
                            Link to a patient
                          </Button>
                        )}
                        {canCancel && row.status === APPOINTMENT_STATUS.BOOKED && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={cancelling}
                            aria-label={`Cancel the appointment of ${patient?.fullName ?? "the patient"}`}
                            onClick={() => confirmCancel(row)}
                          >
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                    {linking === row._id && patient && (
                      <tr>
                        <td colSpan={6} className="p-3">
                          <LinkPatientPanel
                            booking={{ ...row, patientSnapshot: patient }}
                            canCreatePatient={canCreatePatient}
                            onClose={() => setLinking(null)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && data.totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between">
          <Button variant="outline" disabled={!data.hasPreviousPage} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {data.currentPage} of {data.totalPages}
          </span>
          <Button variant="outline" disabled={!data.hasNextPage} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
};

export default OnlineBookings;
