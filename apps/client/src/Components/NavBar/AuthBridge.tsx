"use client";

import { createContext, useContext, useEffect } from "react";

import { AuthContext } from "Contexts/AuthContext";

import { notifyAuthStatusChanged } from "hooks/useAuthStatus";

export type AuthValue = NonNullable<React.ContextType<typeof AuthContext>>;

/** Set by the shell: where the AuthBridge hands the page's session up. */
export const ShellAuthContext = createContext<((auth: AuthValue | null) => void) | null>(null);

/**
 * The account pages' AuthProvider sits inside the shell's `<main>`, so that
 * its loader stays inside the shell while the session is asked. This bridge,
 * rendered inside that AuthProvider, hands its value up to the shell, which
 * gives it to the bar and the warning bar: the account's name at once, its
 * logout (which clears the session query and goes to the landing page) and
 * the email-confirmation state. Renders nothing.
 */
const AuthBridge = () => {
  const auth = useContext(AuthContext);
  const setShellAuth = useContext(ShellAuthContext);

  useEffect(() => {
    setShellAuth?.(auth ?? null);
  }, [auth, setShellAuth]);

  useEffect(() => () => setShellAuth?.(null), [setShellAuth]);

  // A sign-in or sign-out on this page shows in the bar at once, not at the
  // next check of the status cookie.
  const userData = auth?.userData;
  useEffect(() => {
    notifyAuthStatusChanged();
  }, [userData]);

  return null;
};

export default AuthBridge;
