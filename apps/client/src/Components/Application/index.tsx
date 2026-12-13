"use client";
import { useEffect, useState } from "react";

import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import {
  APP_NAME,
  Button,
  ButtonLink,
  CardRow,
  formatDateTime,
  Loader,
  Notice,
  PageMessage,
} from "@nizar-repo/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PageHead from "Components/Auth/PageHead";
import ConfirmEmailPrompt from "Components/EmailConfirmation/ConfirmEmailPrompt";
import { useSessionClaims } from "Contexts/AuthContext";
import { updateSession } from "Contexts/AuthContext/sessionHandlers";

import Link from "next/link";

import {
  ApplicationDraft,
  clearDraft,
  fetchMyApplications,
  readDraft,
} from "helpers/applicationClient";
import {
  DoctorApplication,
  emptyApplication,
  toApplicationInput,
} from "helpers/applications";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";
import { goTo } from "helpers/navigation";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";

import ApplicationForm from "./ApplicationForm";

export const MY_APPLICATIONS_QUERY_KEY = ["myApplications"] as const;

/** The practices' time zone, where "Sent on" is read. */
const TIME_ZONE = "Africa/Tunis";

const APPLY_INTRO =
  "Tell us about your practice. An administrator checks your licence; once approved, your practice is created and you get the dashboard.";

export const NOT_READY_YET =
  "Not ready yet. This can take a minute. Check again shortly, or sign out and sign in again.";

/** What the applicant sent, as the message's rows. */
const details = (application: DoctorApplication) => {
  const { address } = application;
  const rows: [string, string | undefined][] = [
    ["Practice name", application.practiceName],
    ["Street", address?.street],
    ["Postal code", address?.postalCode],
    ["City", address?.city],
    ["Country", address?.country],
    ["Phone number", application.phoneNumber],
    ["Licence number", application.licenceNumber],
    ["Sent on", application.createdAt ? formatDateTime(application.createdAt, TIME_ZONE) : undefined],
  ];
  return rows
    .filter(([, value]) => value)
    .map(([label, value]) => (
      <CardRow key={label} term={label}>
        {value}
      </CardRow>
    ));
};

const Head = () => <PageHead align="start" title="Your application" sub={`Dentists apply to run their practice on ${APP_NAME}`} />;

/**
 * The account's doctor application (flow f06): its status, and the form
 * whenever the account may (re)apply.
 */
const Application = () => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const claims = useSessionClaims();
  // A sign-up whose application could not be sent left it here (this tab).
  const [draft, setDraft] = useState<ApplicationDraft | null>(() => readDraft());
  const [opening, setOpening] = useState(false);
  // "Check again" asked and the access is still not there (f06-03a).
  const [notReady, setNotReady] = useState(false);

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: MY_APPLICATIONS_QUERY_KEY,
    queryFn: fetchMyApplications,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const onSent = () => {
    clearDraft();
    setDraft(null);
    toast({ type: "success", message: "Application sent" });
    void queryClient.invalidateQueries({ queryKey: MY_APPLICATIONS_QUERY_KEY });
  };

  const latest = data?.applications[0];
  // A draft is only for an account whose sign-up could not send any
  // application; once one exists, it is stale.
  const staleDraft = Boolean(latest && draft);
  useEffect(() => {
    if (staleDraft) clearDraft();
  }, [staleDraft]);

  /** Gets a token with the new role (the existing refresh), then the dashboard. */
  const openDashboard = async () => {
    setOpening(true);
    try {
      const session = await updateSession();
      if (session?.sessionStatus === SESSION_STATUS.SESSION_UPDATED) {
        goTo("/dashboard");
        return;
      }
      toast({ type: "error", message: "Your session has ended: sign in again" });
      goTo("/login");
    } catch {
      toast({ type: "error", message: "Something went wrong. Please try again." });
    } finally {
      setOpening(false);
    }
  };

  /** Asks again; says so when the access is still not there. */
  const checkAgain = async () => {
    setNotReady(false);
    const result = await refetch();
    const now = result.data?.applications[0];
    if (!(now?.status === "APPROVED" && now.roleGranted)) setNotReady(true);
  };

  if (isPending)
    return (
      <>
        <Head />
        <Loader label="Loading your application..." />
      </>
    );
  if (isError)
    return (
      <PageMessage
        tone="error"
        role="alert"
        title="Your application could not be loaded"
        text={(error as Error)?.message || "Your application could not be loaded."}
        actions={
          <Button type="button" loading={isFetching} loadingLabel="Loading..." onClick={() => void refetch()}>
            Try again
          </Button>
        }
      />
    );

  if (latest?.status === "PENDING")
    return (
      <>
        <Head />
        <PageMessage
          tone="warning"
          headingLevel={2}
          title="Your application is under review"
          text="An administrator checks every application. Come back to this page to see the decision; until then your account has no dashboard access."
          details={details(latest)}
          actions={
            <ButtonLink as={Link} href="/" variant="secondary">
              Back to the home page
            </ButtonLink>
          }
        />
      </>
    );

  if (latest?.status === "APPROVED" && latest.roleGranted)
    return (
      <>
        <Head />
        <PageMessage
          tone="success"
          headingLevel={2}
          title="Your application was approved"
          text={`Your practice ${latest.practiceName} is ready and you are its doctor. Open the dashboard to start working.`}
          actions={
            <Button type="button" loading={opening} loadingLabel="Opening..." onClick={() => void openDashboard()}>
              Open the dashboard
            </Button>
          }
        />
      </>
    );

  if (latest?.status === "APPROVED")
    return (
      <>
        <Head />
        <PageMessage
          tone="success"
          headingLevel={2}
          title="Your application was approved"
          text={`Your practice ${latest.practiceName} has been created. Your access is being finalised; check again in a moment.`}
          status={notReady && !isFetching ? NOT_READY_YET : undefined}
          actions={
            <Button
              type="button"
              variant="secondary"
              loading={isFetching}
              loadingLabel="Checking..."
              onClick={() => void checkAgain()}
            >
              Check again
            </Button>
          }
        />
      </>
    );

  // No application yet, or the last one was rejected: the form.
  const rejected = latest?.status === "REJECTED" ? latest : undefined;
  const activeDraft = latest ? null : draft;
  // Applying needs a confirmed address (A32): said up front (the shell's
  // warning bar has the button for a new link); a sign-up that kept its
  // application for that reason says nothing more.
  const unconfirmed = claims?.emailConfirmed === false;
  const draftWaitsForEmail = activeDraft?.message === EMAIL_NOT_CONFIRMED_MESSAGE;
  const initialValues = activeDraft?.values ?? (rejected ? toApplicationInput(rejected) : emptyApplication());
  const draftFailed = Boolean(activeDraft && !draftWaitsForEmail);

  const notices = (
    <>
      {unconfirmed && <ConfirmEmailPrompt action="apply" live="none" resend={false} />}
      {draftWaitsForEmail && !unconfirmed && (
        <p role="status" className="m-0 text-small text-text-muted">
          Your account was created and your application is filled in below: send it now.
        </p>
      )}
      {draftFailed && activeDraft && (
        <Notice role="alert" tone="error">
          {`Your account was created, but your application could not be sent: ${activeDraft.message} Check the details and send it again.`}
        </Notice>
      )}
    </>
  );

  return (
    <>
      <Head />
      {rejected && (
        <PageMessage
          tone="error"
          headingLevel={2}
          start
          title="Your application was rejected"
          text="You can correct the details below and apply again."
          quote={
            rejected.rejectionReason
              ? { label: "Reason given by the administrator:", text: rejected.rejectionReason }
              : undefined
          }
        />
      )}
      <ApplicationForm
        key={rejected?._id ?? "new"}
        title={rejected ? "Apply again" : "Apply as a dentist"}
        description={APPLY_INTRO}
        notices={unconfirmed || draftWaitsForEmail || draftFailed ? notices : undefined}
        initialValues={initialValues}
        onSent={onSent}
        resendInPrompt={!unconfirmed}
        submitLabel={rejected || draftFailed ? "Send again" : "Send application"}
      />
    </>
  );
};

export default Application;
