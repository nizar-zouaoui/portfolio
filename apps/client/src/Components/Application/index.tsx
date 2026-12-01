"use client";
import { ReactNode, useEffect, useState } from "react";

import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { Button, Loader } from "@nizar-repo/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ConfirmEmailPrompt from "Components/EmailConfirmation/ConfirmEmailPrompt";
import { useSessionClaims } from "Contexts/AuthContext";
import { updateSession } from "Contexts/AuthContext/sessionHandlers";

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

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="unified-form-container w-full space-y-4">
    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h2>
    {children}
  </section>
);

const Text = ({ children }: { children: ReactNode }) => (
  <p className="text-gray-600 dark:text-gray-400">{children}</p>
);

/** What the applicant sent, as a list. */
const Details = ({ application }: { application: DoctorApplication }) => {
  const { address } = application;
  const rows: [string, string | undefined][] = [
    ["Practice name", application.practiceName],
    ["Street", address?.street],
    ["Postal code", address?.postalCode],
    ["City", address?.city],
    ["Country", address?.country],
    ["Phone number", application.phoneNumber],
    ["Licence number", application.licenceNumber],
    ["Sent on", new Date(application.createdAt).toLocaleDateString()],
  ];
  return (
    <dl className="divide-y divide-neutral-200 dark:divide-neutral-700">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="py-2 grid grid-cols-3 gap-4">
            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
            <dd className="text-sm text-gray-900 dark:text-white col-span-2">{value}</dd>
          </div>
        ))}
    </dl>
  );
};

/**
 * The account's doctor application: its status, and the form whenever the
 * account may (re)apply. Everything the applicant needs to know is here,
 * because the product sends no email yet.
 */
const Application = () => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const claims = useSessionClaims();
  // A sign-up whose application could not be sent left it here (this tab).
  const [draft, setDraft] = useState<ApplicationDraft | null>(() => readDraft());
  const [opening, setOpening] = useState(false);

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: MY_APPLICATIONS_QUERY_KEY,
    queryFn: fetchMyApplications,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const onSent = () => {
    clearDraft();
    setDraft(null);
    toast({ type: "success", message: "Application sent", timer: 2000 });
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
      toast({ type: "error", message: "Your session has ended: sign in again", timer: 3000 });
      goTo("/login");
    } catch {
      toast({ type: "error", message: "Something went wrong. Please try again.", timer: 3000 });
    } finally {
      setOpening(false);
    }
  };

  if (isPending) return <Loader />;
  if (isError)
    return (
      <Card title="Your application">
        <Text>{(error as Error)?.message || "Your application could not be loaded."}</Text>
        <Button variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </Card>
    );


  if (latest?.status === "PENDING")
    return (
      <Card title="Your application is under review">
        <Text>
          An administrator checks every application. Come back to this page to
          see the decision; until then your account has no dashboard access.
        </Text>
        <Details application={latest} />
      </Card>
    );

  if (latest?.status === "APPROVED" && latest.roleGranted)
    return (
      <Card title="Your application was approved">
        <Text>
          Your practice {latest.practiceName} is ready and you are its doctor.
          Open the dashboard to start working.
        </Text>
        <Button variant="primary" size="lg" disabled={opening} onClick={() => void openDashboard()}>
          {opening ? "Opening..." : "Open the dashboard"}
        </Button>
      </Card>
    );

  if (latest?.status === "APPROVED")
    return (
      <Card title="Your application was approved">
        <Text>
          Your practice {latest.practiceName} has been created. Your access is
          being finalised; check again in a moment.
        </Text>
        <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          Check again
        </Button>
      </Card>
    );

  // No application yet, or the last one was rejected: the form.
  const rejected = latest?.status === "REJECTED" ? latest : undefined;
  const activeDraft = latest ? null : draft;
  // Applying needs a confirmed address (A32): said up front, with the button
  // for a new link; a sign-up that kept its application for that reason
  // says nothing more.
  const unconfirmed = claims?.emailConfirmed === false;
  const draftWaitsForEmail = activeDraft?.message === EMAIL_NOT_CONFIRMED_MESSAGE;
  const initialValues = activeDraft?.values ?? (rejected ? toApplicationInput(rejected) : emptyApplication());

  return (
    <div className="space-y-6">
      {rejected ? (
        <Card title="Your application was rejected">
          <Text>Reason given by the administrator:</Text>
          <blockquote className="border-l-4 border-error-500 pl-4 text-gray-900 dark:text-white">
            {rejected.rejectionReason}
          </blockquote>
          <Text>You can correct the details below and apply again.</Text>
        </Card>
      ) : (
        <Card title="Apply as a dentist">
          <Text>
            Tell us about your practice. An administrator checks your licence;
            once approved, your practice is created and you get the dashboard.
          </Text>
        </Card>
      )}
      {unconfirmed && <ConfirmEmailPrompt action="apply" live="none" />}
      {draftWaitsForEmail && !unconfirmed && (
        <p role="status" className="text-sm text-gray-700 dark:text-gray-300">
          Your account was created and your application is filled in below: send it now.
        </p>
      )}
      {activeDraft && !draftWaitsForEmail && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          Your account was created, but your application could not be sent:{" "}
          {activeDraft.message} Check the details and send it again.
        </p>
      )}
      <ApplicationForm
        key={rejected?._id ?? "new"}
        initialValues={initialValues}
        onSent={onSent}
        submitLabel={rejected || (activeDraft && !draftWaitsForEmail) ? "Send again" : "Send application"}
      />
    </div>
  );
};

export default Application;
