import React from "react";

import { Button } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAuth from "contexts/AuthContext/useAuth";

import SEOHelmet from "components/SEO";

/**
 * Shown instead of the clinic pages to a signed-in account whose role does not
 * give it access yet: an administrator has to grant it first.
 */
const AwaitingAccess: React.FC = () => {
  const { userData, logout, refreshSession } = useAuth();

  return (
    <div className="content-reading py-10 text-center space-y-6">
      <SEOHelmet
        title="Waiting for access"
        description="Your account is waiting for an administrator to grant access."
      />
      <Icons.Clock className="w-12 h-12 mx-auto text-warning-600" />
      <h1 className="page-title">Waiting for access</h1>
      <p className="page-description">
        Your account{" "}
        {userData?.email ? (
          <strong data-testid="awaiting-access-email" className="wrap-anywhere">
            {userData.email}
          </strong>
        ) : null}{" "}
        has been created, but it cannot open the clinic yet. An administrator
        has to grant it access first.
      </p>
      <p className="page-description">
        Once access is granted, choose Check again, or sign in again.
      </p>
      <div className="flex justify-center gap-3">
        <Button variant="outline" onClick={() => refreshSession()}>
          Check again
        </Button>
        <Button variant="primary" onClick={() => logout()}>
          Sign out
        </Button>
      </div>
    </div>
  );
};

export default AwaitingAccess;
