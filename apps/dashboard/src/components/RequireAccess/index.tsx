import { ReactNode } from "react";

import useAccess from "contexts/AuthContext/useAccess";

import PageMessage from "components/PageMessage";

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
    <PageMessage
      title="No access"
      text="Your account does not have access to this page."
    />
  );
};

export default RequireAccess;
