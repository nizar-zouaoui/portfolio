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
    <div className="content-reading py-10 text-center">
      <h1 className="page-title mb-2">
        No access
      </h1>
      <p className="page-description">
        Your account does not have access to this page.
      </p>
    </div>
  );
};

export default RequireAccess;
