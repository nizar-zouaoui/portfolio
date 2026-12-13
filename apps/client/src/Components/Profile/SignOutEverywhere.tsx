"use client";
import { useId, useState } from "react";

import { Button, Card, CardFooter, CardHeader, ConfirmDialog, Notice, useIsPhone } from "@nizar-repo/ui";
import { signOutEverywhere } from "Contexts/AuthContext/sessionHandlers";

import { notifyAuthStatusChanged } from "hooks/useAuthStatus";

/**
 * "Sign out everywhere" (f05-04): ends every session of the account, on
 * every device and browser, this one included. It asks first (P15), because
 * it signs this device out too. Other browsers are signed out at their next
 * renewal, at the latest when their access token expires (15 minutes by
 * default).
 */
const SignOutEverywhere = ({
  onSignedOut = () => window.location.assign("/"),
}: {
  /** Where to go once it is done (a full page load by default). */
  onSignedOut?: () => void;
}) => {
  const titleId = useId();
  const phone = useIsPhone();
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const signOut = async () => {
    setPending(true);
    setFailed(false);
    const done = await signOutEverywhere();
    setPending(false);
    setAsking(false);
    if (!done) {
      setFailed(true);
      return;
    }
    notifyAuthStatusChanged();
    onSignedOut();
  };

  return (
    <Card as="section" padding="none" aria-labelledby={titleId}>
      <CardHeader title="Sessions" titleId={titleId} headingLevel={2} />
      <div className="flex flex-col gap-4 px-6 py-4">
        <p className="m-0 text-small text-text-muted">
          Signed in on a computer or phone you no longer use? Sign out everywhere ends every session of your
          account, this one included. Other devices are signed out within 15 minutes.
        </p>
        {failed && (
          <Notice role="alert" tone="error">
            Signing out everywhere did not work. Please try again.
          </Notice>
        )}
      </div>
      <CardFooter>
        <Button
          type="button"
          variant="secondary"
          size={phone ? "lg" : "md"}
          full={phone}
          onClick={() => setAsking(true)}
        >
          Sign out everywhere
        </Button>
      </CardFooter>
      {asking && (
        <ConfirmDialog
          title="Sign out everywhere?"
          message="Every device where you are signed in, this one included, is signed out. You sign in again with your email address and password."
          confirmLabel="Sign out everywhere"
          cancelLabel="Cancel"
          icon="sign-out"
          loading={pending}
          loadingLabel="Signing out..."
          onConfirm={() => void signOut()}
          onCancel={() => setAsking(false)}
        />
      )}
    </Card>
  );
};

export default SignOutEverywhere;
