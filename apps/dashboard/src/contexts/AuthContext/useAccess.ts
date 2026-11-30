import { useCallback, useMemo } from "react";

import { Access, decodeTokenPayload, hasPrivilege } from "helpers/clinicAccess";

import useAuth from "./useAuth";

/**
 * What the signed-in account's token allows: `can(access)` answers with the
 * APIs' rule, `practiceId` is the account's practice (if any). Recomputed
 * whenever the session's token changes (login, refresh).
 */
const useAccess = () => {
  const { token } = useAuth();
  const payload = useMemo(() => decodeTokenPayload(token), [token]);
  const can = useCallback(
    (access: Access) => hasPrivilege(payload, access),
    [payload]
  );
  return { can, practiceId: payload?.practiceId };
};

export default useAccess;
