import { useEffect, useState } from "react";

import { fetchMyApplications } from "helpers/applicationClient";

/**
 * Whether the navbar links to /application: a signed-in account that has
 * an application but no dashboard access yet (pending, rejected, or
 * approved before its session was refreshed). Asked once per sign-in; any
 * failure simply hides the link.
 */
const useApplicationLink = (hasSession: boolean) => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!hasSession) return;
    let cancelled = false;
    fetchMyApplications()
      .then(({ applications, hasDashboardAccess }) => {
        if (!cancelled) setShow(!hasDashboardAccess && applications.length > 0);
      })
      .catch(() => {
        if (!cancelled) setShow(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasSession]);

  return hasSession && show;
};

export default useApplicationLink;
