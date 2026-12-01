import { Link } from "react-router";

import { MedicalHistoryRouteTypes } from "@nizar-repo/medical-histories-types";
import {
  AppointmentStatusBadge,
  Button,
  ButtonLink,
  ControlledDataTable,
  countLabel,
  formatDate,
  formatDateTime,
  formatDateWithWeekday,
  formatPrice,
  formatTime,
  Notice,
  PageHeader,
  PaymentStatusBadge,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";

import { SectionIcon } from "components/Layout/sectionIcons";
import SEOHelmet from "components/SEO";

import { WRITE_MEDICAL_HISTORIES, WRITE_PATIENTS } from "helpers/clinicAccess";

import useAppointmentsList, {
  ARCHIVED_PATIENT_NOTICE,
} from "./useAppointmentsList";

/** "Tue 5 Mar 2030, 10:30": how a row's appointment is named. */
const appointmentLabel = (startsAt: Date | string) => formatDateTime(startsAt);

const AppointmentsList = () => {
  const {
    medicalHistory,
    query,
    setQuery,
    patient,
    deleteAppointment,
    isDeleteLoading,
    unlinkAccount,
    isUnlinking,
    restorePatient,
    isRestoring,
  } = useAppointmentsList();
  const { can } = useAccess();
  const link = medicalHistory?.link ?? null;

  return (
    <div className="content-wide">
      <SEOHelmet
        description="Patient appointment history and medical procedure tracking system."
        title="Appointments - Dashboard"
      />

      <PageHeader
        icon={<SectionIcon.appointments />}
        title="Appointments"
        description={`${patient.fullName} · ${countLabel(medicalHistory?.totalCount ?? 0, "appointment")}`}
        actions={
          <ButtonLink
            as={Link}
            to={`/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments/add`}
            leftIcon={<Icons.Plus className="w-4 h-4" />}
          >
            New appointment
          </ButtonLink>
        }
      />

      {patient.archived && (
        <Notice
          role="status"
          aria-label="Archived patient"
          tone="warning"
          className="mb-6"
          title="Archived patient"
          stacked
          actions={
            can(WRITE_PATIENTS) && (
              <Button
                variant="outline"
                size="sm"
                disabled={isRestoring}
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
          className="mb-6"
          title="Linked to an online account"
          stacked
          actions={
            can(WRITE_MEDICAL_HISTORIES) && (
              <Button
                variant="outline"
                size="sm"
                disabled={isUnlinking}
                onClick={unlinkAccount}
              >
                Unlink
              </Button>
            )
          }
        >
          <span className="block">
            Account: <strong>{link.accountEmail ?? "unknown"}</strong>
            {link.linkedByEmail ? ` · linked by ${link.linkedByEmail}` : ""}
            {` on ${formatDate(link.linkedAt)}`}
          </span>
          <span className="mt-1 block">
            The account sees this record's appointments (never your notes),
            and its new online bookings come into this record.
          </span>
        </Notice>
      )}

      <ControlledDataTable<
        MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"]["items"][number]
      >
        columns={[
          {
            title: "Appointment date",
            className: "cell-nowrap",
            cell: (row) => (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-secondary-100 dark:bg-neutral-700 rounded-full flex items-center justify-center">
                  <Icons.Calendar className="w-5 h-5 text-secondary-600 dark:text-secondary-300" />
                </div>
                <div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    {formatDateWithWeekday(row.startsAt)}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {formatTime(row.startsAt)} to{" "}
                    {formatTime(row.endsAt)}
                  </div>
                </div>
              </div>
            ),
          },
          {
            title: "Medical acts",
            className: "cell-text",
            cell: (row) => (
              <div className="flex flex-col gap-2">
                {row.acts.map((act, index) => (
                  <div
                    key={`${act.id}-${index}`}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-primary-100 dark:bg-primary-900 text-primary-800 dark:text-primary-200 rounded-lg text-sm"
                  >
                    <Icons.ClipboardList className="w-3 h-3" />
                    {/* The name and price the act was put on the appointment with. */}
                    <span className="font-medium">
                      {act.name ?? "Act no longer available"}
                    </span>
                    {typeof act.price === "number" && (
                      <span>{formatPrice(act.price)}</span>
                    )}
                    {act.teeth && (
                      <span className="text-xs bg-primary-200 dark:bg-primary-800 px-2 py-1 rounded-sm">
                        Tooth {act.teeth}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ),
          },
          {
            title: "Status",
            className: "cell-nowrap",
            cell: (row) => (
              <AppointmentStatusBadge
                status={row.status}
                cancelledBy={row.cancelledBy}
              />
            ),
          },
          {
            title: "Payment status",
            className: "cell-nowrap",
            cell: (row) => <PaymentStatusBadge status={row.paymentStatus} />,
          },
          {
            title: "Actions",
            className: "cell-nowrap",
            cell: (row) => (
              <div className="flex items-center gap-2">
                <ButtonLink
                  as={Link}
                  to={`/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments/edit/${row._id}`}
                  variant="outline"
                  size="sm"
                >
                  <Icons.Edit className="w-3 h-3" />
                  Edit
                </ButtonLink>
                <Button
                  disabled={isDeleteLoading}
                  variant="error-outline"
                  size="sm"
                  onClick={() =>
                    deleteAppointment(
                      row._id.toString(),
                      appointmentLabel(row.startsAt),
                    )
                  }
                  className="flex items-center gap-1"
                >
                  {isDeleteLoading ? (
                    <Icons.LoadingSpinner className="w-3 h-3" />
                  ) : (
                    <Icons.Delete className="w-3 h-3" />
                  )}
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
        keyExtractor={(item) => item._id.toString()}
        emptyIcon={<Icons.Calendar size="lg" />}
        emptyStateMessage="No appointments for this patient yet."
        showSearch
        data={medicalHistory}
        isLoading={false}
        query={query}
        setQuery={setQuery}
      />
    </div>
  );
};

export default AppointmentsList;
