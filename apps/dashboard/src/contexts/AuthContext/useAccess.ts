import { useCallback } from "react";

import { Access, hasPrivilege } from "helpers/clinicAccess";

import useAuth from "./useAuth";

/**
 * What the signed-in account's claims allow: `can(access)` answers with the
 * APIs' rule, `practiceId` is the account's practice (if any). The claims
 * come from the Next server's session routes (the page holds no token) and
 * change at login and at every renewal. Display only: the APIs decide.
 */
const useAccess = () => {
  const { claims } = useAuth();
  const can = useCallback((access: Access) => hasPrivilege(claims, access), [claims]);
  return { can, practiceId: claims?.practiceId ?? undefined };
};

export default useAccess;
