import React, { useState } from "react";

import { Button, PageMessage, useIsPhone } from "@nizar-repo/ui";
import useAuth from "contexts/AuthContext/useAuth";

import SEOHelmet from "components/SEO";

/** The answer of "Check again" while access is still missing (proposal P24). */
export const STILL_WAITING_MESSAGE =
  "Access has not been granted yet. Check again once an administrator has approved your account.";

/**
 * Shown instead of the clinic pages to a signed-in account whose role does not
 * give it access yet: an administrator has to grant it first (boards f07-04,
 * f07-04a).
 */
const AwaitingAccess: React.FC = () => {
  const { userData, logout, refreshSession } = useAuth();
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  /**
   * Asks for a fresh session. With access granted, the clinic pages replace
   * this one; otherwise the status line says it is still missing.
   */
  const checkAgain = async () => {
    setChecking(true);
    setStatus(null);
    try {
      await refreshSession();
    } finally {
      setChecking(false);
      setStatus(STILL_WAITING_MESSAGE);
    }
  };

  return (
    <div className="flex justify-center desktop:pt-12">
      <SEOHelmet
        title="Waiting for access"
        description="Your account is waiting for an administrator to grant access."
      />
      <PageMessage
        className="w-full max-w-content-reading"
        tone="warning"
        icon="clock"
        title="Waiting for access"
        plain
        text={
          <>
            Your account{" "}
            {userData?.email ? (
              <strong data-testid="awaiting-access-email" className="wrap-anywhere">
                {userData.email}
              </strong>
            ) : null}{" "}
            has been created, but it cannot open the clinic yet. An administrator has to grant it access first.
          </>
        }
        actions={
          <>
            <Button variant="secondary" size={size} full={phone} icon="sign-out" onClick={() => logout()}>
              Sign out
            </Button>
            <Button size={size} full={phone} loading={checking} loadingLabel="Checking..." onClick={() => void checkAgain()}>
              Check again
            </Button>
          </>
        }
        status={status}
        foot="Once access is granted, choose Check again, or sign in again."
      />
    </div>
  );
};

export default AwaitingAccess;
