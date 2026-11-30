"use client";
import { useState } from "react";

import { Button } from "@nizar-repo/ui";
import { signOutEverywhere } from "Contexts/AuthContext/sessionHandlers";

import { notifyAuthStatusChanged } from "hooks/useAuthStatus";

/**
 * "Sign out everywhere": ends every session of the account, on every
 * device and browser, this one included. Other browsers are signed out at
 * their next renewal, at the latest when their access token expires (15
 * minutes by default).
 */
const SignOutEverywhere = ({
  onSignedOut = () => window.location.assign("/"),
}: {
  /** Where to go once it is done (a full page load by default). */
  onSignedOut?: () => void;
}) => {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const signOut = async () => {
    setPending(true);
    setFailed(false);
    const done = await signOutEverywhere();
    setPending(false);
    if (!done) {
      setFailed(true);
      return;
    }
    notifyAuthStatusChanged();
    onSignedOut();
  };

  return (
    <section aria-labelledby="sessions-heading" className="unified-card p-6 space-y-4">
      <h2 id="sessions-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
        Sessions
      </h2>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Signed in on a computer or phone you no longer use? Sign out everywhere ends every session
        of your account, this one included. Other devices are signed out within 15 minutes.
      </p>
      {failed && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          Signing out everywhere did not work. Please try again.
        </p>
      )}
      <Button type="button" variant="outline" disabled={pending} onClick={() => void signOut()}>
        {pending ? "Signing out..." : "Sign out everywhere"}
      </Button>
    </section>
  );
};

export default SignOutEverywhere;
