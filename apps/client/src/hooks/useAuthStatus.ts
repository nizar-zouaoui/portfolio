import { useEffect, useState } from "react";

import { hasValidClientSession } from "../helpers/authStatus";

const AUTH_STATUS_EVENT = "auth-status-change";

/**
 * Makes every `useAuthStatus` on the page re-read the status cookie now,
 * instead of at its next poll. Call it after the session was changed from
 * this page (for example after a logout).
 */
export const notifyAuthStatusChanged = () => {
  window.dispatchEvent(new Event(AUTH_STATUS_EVENT));
};

/**
 * Custom hook to monitor authentication status from client-side indicators
 */
export const useAuthStatus = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  useEffect(() => {
    // Initial check
    const checkAuthStatus = () => {
      const authStatus = hasValidClientSession();
      setIsAuthenticated(authStatus);
    };

    checkAuthStatus();

    // Poll for changes every 5 seconds (reasonable interval)
    const interval = setInterval(checkAuthStatus, 5000);
    // A change made from this page is picked up at once.
    window.addEventListener(AUTH_STATUS_EVENT, checkAuthStatus);

    return () => {
      clearInterval(interval);
      window.removeEventListener(AUTH_STATUS_EVENT, checkAuthStatus);
    };
  }, []);

  return isAuthenticated;
};
