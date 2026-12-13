import { ReactNode } from "react";
import { FormProvider } from "react-hook-form";
import { Link } from "react-router";

import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import {
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  Dialog,
  formatDateTime,
  Notice,
  PageHeader,
  Textarea,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import PageMessage from "components/PageMessage";
import SEOHelmet from "components/SEO";

import { WRITE_ALL_APPLICATIONS } from "helpers/clinicAccess";

import useApplicationDetail from "./useApplicationDetail";
import { ApplicationStatusBadge } from "../ApplicationStatusBadge";
import {
  PageLoading,
} from "../../Practices/setupParts";
import usePhoneSize from "../../Practices/usePhoneSize";

const { PENDING, APPROVED, REJECTED } = DOCTOR_APPLICATION_STATUS;

const CARD_TITLE_ID = "application-title";
const REJECT_FORM_ID = "reject-application";

const when = (date?: string) => (date ? formatDateTime(date) : "-");

const Row = ({ term, children }: { term: string; children: ReactNode }) => (
  <CardRow term={term}>
    <span className="wrap-anywhere">{children || "-"}</span>
  </CardRow>
);

/** One doctor application with every field, and the administrator's decision (flows f14-02 to f14-06). */
const ApplicationDetail = () => {
  const { can } = useAccess();
  const canDecide = can(WRITE_ALL_APPLICATIONS);
  const { phone, size } = usePhoneSize();
  const {
    application,
    isLoading,
    loadFailed,
    approve,
    retry,
    rejectForm,
    onReject,
    rejectOpen,
    openReject,
    closeReject,
    isRejecting,
    isApproving,
    isBusy,
  } = useApplicationDetail();

  const seo = (
    <SEOHelmet description="Doctor application" title="Application" />
  );
  const back = (
    <ButtonLink
      as={Link}
      to="/applications"
      variant="secondary"
      size={size}
      full={phone}
    >
      Applications
    </ButtonLink>
  );

  if (loadFailed)
    return (
      <>
        {seo}
        <PageMessage
          title="Application not found"
          text="This application does not exist or was removed."
          plain
          actions={
            <ButtonLink as={Link} to="/applications" size={size}>
              Applications
            </ButtonLink>
          }
        />
      </>
    );
  if (isLoading || !application)
    return (
      <>
        {seo}
        <PageLoading />
      </>
    );

  const roleNotGranted =
    application.status === APPROVED && !application.roleGranted;
  const approved = application.status === APPROVED && !roleNotGranted;

  let footer: ReactNode = null;
  if (canDecide && application.status === PENDING)
    footer = (
      <>
        <Button
          type="button"
          variant="destructive-outline"
          size={size}
          full={phone}
          disabled={isBusy}
          onClick={openReject}
        >
          Reject
        </Button>
        <Button
          type="button"
          size={size}
          full={phone}
          loading={isApproving}
          loadingLabel="Approving..."
          disabled={isRejecting}
          onClick={approve}
        >
          Approve
        </Button>
      </>
    );
  else if (canDecide && roleNotGranted)
    footer = (
      <Button
        type="button"
        size={size}
        full={phone}
        loading={isApproving}
        loadingLabel="Retrying..."
        onClick={retry}
      >
        Retry
      </Button>
    );
  else if (approved)
    footer = (
      <ButtonLink
        as={Link}
        to="/practices"
        variant="secondary"
        size={size}
        full={phone}
      >
        See it in all practices
      </ButtonLink>
    );

  return (
    <>
      {seo}
      <PageHeader
        icon="id-card"
        title="Application"
        count="Approve or reject a dentist's application."
        actions={back}
      />
      <div className="flex w-full max-w-content-reading flex-col gap-6">
        {roleNotGranted && (
          <Notice tone="warning">
            The application is approved and its practice exists, but the
            applicant has not been made its doctor yet: the role could not be
            granted. Retry to finish the approval; no second practice is
            created.
          </Notice>
        )}
        <Card
          as="section"
          padding="none"
          termsWide
          aria-labelledby={CARD_TITLE_ID}
        >
          <CardHeader
            title={
              <span className="wrap-anywhere">{application.practiceName}</span>
            }
            titleId={CARD_TITLE_ID}
            headingLevel={2}
            badge={
              <ApplicationStatusBadge
                status={application.status}
                roleGranted={application.roleGranted}
                className="ml-auto"
              />
            }
            className="flex-wrap gap-y-1"
          >
            <p className="order-last m-0 basis-full text-small text-text-muted wrap-anywhere">
              {application.applicantEmail}
            </p>
          </CardHeader>
          <CardBody>
            <Row term="Applicant email">{application.applicantEmail}</Row>
            <Row term="Applicant account">{application.userId}</Row>
            <Row term="Practice name">{application.practiceName}</Row>
            <Row term="Street">{application.address?.street}</Row>
            <Row term="Postal code">{application.address?.postalCode}</Row>
            <Row term="City">{application.address?.city}</Row>
            <Row term="Country">{application.address?.country}</Row>
            <Row term="Phone number">{application.phoneNumber}</Row>
            <Row term="Licence number">{application.licenceNumber}</Row>
            <Row term="Submitted">{when(application.createdAt)}</Row>
            {application.status !== PENDING && (
              <>
                <Row term="Decided">{when(application.decidedAt)}</Row>
                <Row term="Decided by">{application.decidedBy}</Row>
              </>
            )}
            {application.status === REJECTED && (
              <Row term="Rejection reason">{application.rejectionReason}</Row>
            )}
            {application.practiceId && (
              <Row term="Practice id">{application.practiceId}</Row>
            )}
          </CardBody>
          {footer && (
            <CardFooter className="max-desktop:flex-col-reverse max-desktop:items-stretch">
              {footer}
            </CardFooter>
          )}
        </Card>
      </div>

      {rejectOpen && (
        <Dialog
          title="Reject this application?"
          onClose={closeReject}
          busy={isRejecting}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={isRejecting}
                onClick={closeReject}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form={REJECT_FORM_ID}
                variant="destructive"
                loading={isRejecting}
                loadingLabel="Rejecting..."
              >
                Reject
              </Button>
            </>
          }
        >
          <FormProvider {...rejectForm}>
            <form id={REJECT_FORM_ID} onSubmit={onReject} noValidate>
              <p className="mb-4 text-body">
                {`Reject the application of "${application.practiceName}"? The reason is shown to the applicant.`}
              </p>
              <Textarea
                control={rejectForm.control}
                name="reason"
                id="reject-reason"
                label="Reason for rejection"
                placeholder="Shown to the applicant"
                rows={4}
                rules={{
                  required: "A reason is required to reject an application",
                  validate: (value) =>
                    String(value).trim().length > 0 ||
                    "A reason is required to reject an application",
                  maxLength: {
                    value: 1000,
                    message: "The reason must not exceed 1000 characters",
                  },
                }}
              />
            </form>
          </FormProvider>
        </Dialog>
      )}
    </>
  );
};

export default ApplicationDetail;
