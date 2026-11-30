import { ReactNode } from "react";
import { FormProvider } from "react-hook-form";
import { FaUserMd } from "react-icons/fa";
import { Link } from "react-router";

import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import { Button, Input, Loader } from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

import { WRITE_ALL_APPLICATIONS } from "helpers/clinicAccess";

import useApplicationDetail from "./useApplicationDetail";
import { ApplicationStatusBadge } from "../ApplicationStatusBadge";

const { PENDING, APPROVED, REJECTED } = DOCTOR_APPLICATION_STATUS;

const when = (date?: string | Date) => (date ? new Date(date).toLocaleString() : "-");

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="py-2 sm:grid sm:grid-cols-3 sm:gap-4">
    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
    <dd className="text-sm text-gray-900 dark:text-white sm:col-span-2">
      {children || "-"}
    </dd>
  </div>
);

/** One doctor application with every field, and the administrator's decision. */
const ApplicationDetail = () => {
  usePageHeaderInit({
    title: "Applications",
    description: "Approve or reject a dentist's application.",
    icon: <FaUserMd />,
  });
  const { can } = useAccess();
  const canDecide = can(WRITE_ALL_APPLICATIONS);
  const {
    application,
    isLoading,
    loadFailed,
    approve,
    retry,
    rejectForm,
    onReject,
    isBusy,
  } = useApplicationDetail();

  if (loadFailed)
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Application not found
        </h1>
        <Link className="text-primary-600" to="/applications">
          Back to the applications
        </Link>
      </div>
    );
  if (isLoading || !application) return <Loader />;

  const roleNotGranted = application.status === APPROVED && !application.roleGranted;

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <SEOHelmet
        description="Doctor application"
        title="Doctor application - Dashboard"
      />
      <div className="unified-form-container">
        <div className="unified-form-header">
          <FaUserMd className="w-8 h-8 text-primary-600" />
          <div className="grow">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {application.practiceName}
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              {application.applicantEmail}
            </p>
          </div>
          <ApplicationStatusBadge
            status={application.status}
            roleGranted={application.roleGranted}
          />
        </div>

        <dl className="divide-y divide-neutral-200 dark:divide-neutral-700">
          <Field label="Applicant email">{application.applicantEmail}</Field>
          <Field label="Applicant account">
            <span className="font-mono">{application.userId}</span>
          </Field>
          <Field label="Practice name">{application.practiceName}</Field>
          <Field label="Street">{application.address?.street}</Field>
          <Field label="Postal code">{application.address?.postalCode}</Field>
          <Field label="City">{application.address?.city}</Field>
          <Field label="Country">{application.address?.country}</Field>
          <Field label="Phone number">{application.phoneNumber}</Field>
          <Field label="Licence number">{application.licenceNumber}</Field>
          <Field label="Submitted">{when(application.createdAt)}</Field>
          {application.status !== PENDING && (
            <>
              <Field label="Decided">{when(application.decidedAt)}</Field>
              <Field label="Decided by">
                <span className="font-mono">{application.decidedBy}</span>
              </Field>
            </>
          )}
          {application.status === REJECTED && (
            <Field label="Rejection reason">{application.rejectionReason}</Field>
          )}
          {application.practiceId && (
            <Field label="Practice id">
              <span className="font-mono">{application.practiceId}</span>
            </Field>
          )}
        </dl>

        {roleNotGranted && (
          <div
            role="status"
            className="mt-6 rounded-lg border border-warning-300 bg-warning-50 p-4 text-sm text-warning-800 dark:border-warning-700 dark:bg-warning-900 dark:text-warning-100"
          >
            The application is approved and its practice exists, but the
            applicant has not been made its doctor yet: the role could not be
            granted. Retry to finish the approval; no second practice is
            created.
          </div>
        )}

        {canDecide && application.status === PENDING && (
          <div className="mt-6 space-y-6">
            <div className="unified-form-actions">
              <Button
                variant="primary"
                size="lg"
                disabled={isBusy}
                onClick={approve}
              >
                Approve
              </Button>
            </div>
            <FormProvider {...rejectForm}>
              <form onSubmit={onReject} noValidate className="space-y-4">
                <Input
                  control={rejectForm.control}
                  name="reason"
                  label="Reason for rejection"
                  placeholder="Shown to the applicant"
                  rules={{
                    validate: (value) =>
                      String(value).trim().length > 0 ||
                      "A reason is required to reject an application",
                    maxLength: {
                      value: 1000,
                      message: "The reason must not exceed 1000 characters",
                    },
                  }}
                />
                <Button type="submit" variant="error" disabled={isBusy}>
                  Reject
                </Button>
              </form>
            </FormProvider>
          </div>
        )}

        {canDecide && roleNotGranted && (
          <div className="unified-form-actions mt-6">
            <Button variant="primary" size="lg" disabled={isBusy} onClick={retry}>
              Retry
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApplicationDetail;
