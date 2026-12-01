import { useContext, useState } from "react";

import { forgetWelcome } from "@nizar-repo/ui";

import { AuthContext } from "Contexts/AuthContext";
import { deleteSession } from "Contexts/AuthContext/sessionHandlers";

import { notifyAuthStatusChanged, useAuthStatus } from "hooks/useAuthStatus";

const useUserIcon = () => {
  const authContext = useContext(AuthContext);
  const logout = authContext?.logout;
  const userData = authContext?.userData ?? null;
  // The readable AUTH_STATUS cookie: known on the public pages too, where
  // there is no AuthProvider (and so no session refresh) above the navbar.
  const hasSession = useAuthStatus();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (logout) {
      logout();
      return;
    }
    // A public page has no AuthProvider: end the session here. The session
    // is shared with the dashboard, so this signs the visitor out of both.
    setLoggingOut(true);
    try {
      await deleteSession();
      forgetWelcome();
    } catch {
      // The request did not go through: the status cookie is still there,
      // so the navbar keeps showing the signed-in controls.
    } finally {
      notifyAuthStatusChanged();
      setLoggingOut(false);
    }
  };

  return {
    hasSession,
    userData,
    handleLogout,
    loggingOut,
  };
};

export default useUserIcon;
