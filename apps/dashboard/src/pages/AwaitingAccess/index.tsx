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
    <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-6">
      <SEOHelmet
        title="Waiting for access"
        description="Your account is waiting for an administrator to grant access."
      />
      <Icons.Clock className="w-12 h-12 mx-auto text-warning-600" />
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
        Waiting for access
      </h1>
      <p className="text-gray-600 dark:text-gray-400">
        Your account{" "}
        {userData?.email ? (
          <strong data-testid="awaiting-access-email">{userData.email}</strong>
        ) : null}{" "}
        has been created, but it cannot open the clinic yet. An administrator
        has to grant it access first.
      </p>
      <p className="text-gray-600 dark:text-gray-400">
        Once access is granted, choose Check again, or sign in again.
      </p>
      <div className="flex justify-center gap-3">
        <Button variant="outline" onClick={() => refreshSession()}>
          Check again
        </Button>
        <Button variant="primary" onClick={() => logout()}>
          Logout
        </Button>
      </div>
    </div>
  );
};

export default AwaitingAccess;
