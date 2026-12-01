import { ReactNode } from "react";
import { FormProvider } from "react-hook-form";
import { Link } from "react-router";

import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import {
  Button,
  ButtonLink,
  formatDateTime,
  Input,
  Loader,
  Notice,
  PageHeader,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import { SectionIcon } from "components/Layout/sectionIcons";
import PageMessage from "components/PageMessage";
import SEOHelmet from "components/SEO";

import { WRITE_ALL_APPLICATIONS } from "helpers/clinicAccess";

import useApplicationDetail from "./useApplicationDetail";
import { ApplicationStatusBadge } from "../ApplicationStatusBadge";

const { PENDING, APPROVED, REJECTED } = DOCTOR_APPLICATION_STATUS;

const when = (date?: string | Date) =>
  date ? formatDateTime(date) : "-";

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="py-2 sm:grid sm:grid-cols-3 sm:gap-4">
    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
      {label}
    </dt>
    <dd className="text-sm text-gray-900 dark:text-white sm:col-span-2">
      {children || "-"}
    </dd>
  </div>
);

/** One doctor application with every field, and the administrator's decision. */
const ApplicationDetail = () => {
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
      <PageMessage
        title="Application not found"
        text="This application does not exist or was removed."
        action={
          <ButtonLink as={Link} to="/applications" variant="outline">
            Applications
          </ButtonLink>
        }
      />
    );
  if (isLoading || !application) return <Loader />;

  const roleNotGranted =
    application.status === APPROVED && !application.roleGranted;

  return (
    <div className="content-reading">
      <SEOHelmet
        description="Doctor application"
        title="Doctor application - Dashboard"
      />
      <PageHeader
        icon={<SectionIcon.applications />}
        title="Application"
        description="Approve or reject a dentist's application."
      />
      <div className="unified-form-container">
        <div className="unified-form-header">
          <div className="min-w-0 grow">
            <h2 className="section-title wrap-anywhere">
              {application.practiceName}
            </h2>
            <p className="text-sm text-neutral-600 wrap-anywhere dark:text-neutral-300">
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
            <Field label="Rejection reason">
              {application.rejectionReason}
            </Field>
          )}
          {application.practiceId && (
            <Field label="Practice id">
              <span className="font-mono">{application.practiceId}</span>
            </Field>
          )}
        </dl>

        {roleNotGranted && (
          <Notice role="status" tone="warning" className="mt-6">
            The application is approved and its practice exists, but the
            applicant has not been made its doctor yet: the role could not be
            granted. Retry to finish the approval; no second practice is
            created.
          </Notice>
        )}

        {canDecide && application.status === PENDING && (
          <div className="mt-6 space-y-6">
            <div className="unified-form-actions">
              <Button variant="primary" disabled={isBusy} onClick={approve}>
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
            <Button variant="primary" disabled={isBusy} onClick={retry}>
              Retry
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApplicationDetail;
