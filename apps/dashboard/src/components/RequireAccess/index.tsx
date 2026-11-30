import { ReactNode } from "react";

import useAccess from "contexts/AuthContext/useAccess";

import { Access } from "helpers/clinicAccess";

/**
 * Renders `children` only when the account's token grants `access`;
 * otherwise a short notice. The APIs check every request anyway; this keeps
 * a page from opening on a link typed by hand.
 */
const RequireAccess = ({
  access,
  children,
}: {
  access: Access;
  children: ReactNode;
}) => {
  const { can } = useAccess();
  if (can(access)) return <>{children}</>;
  return (
    <div className="max-w-xl mx-auto px-6 py-16 text-center">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
        No access
      </h1>
      <p className="text-gray-600 dark:text-gray-400">
        Your account does not have access to this page.
      </p>
    </div>
  );
};

export default RequireAccess;
