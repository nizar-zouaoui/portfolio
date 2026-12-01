/**
 * The "Welcome to Dentini" toast shows once per sign-in, not on every full
 * page load: the signed-in account is remembered in localStorage (shared by
 * both apps, which run on one origin) until a sign-out or a load that finds
 * no session.
 */
const KEY = "dentini-welcomed";

/** True the first time it is asked for this account since the last sign-out. */
export const shouldWelcome = (userId: string | undefined | null) => {
  if (!userId) return false;
  try {
    if (window.localStorage.getItem(KEY) === userId) return false;
    window.localStorage.setItem(KEY, userId);
  } catch {
    // No storage (private mode, blocked): welcome, as before.
  }
  return true;
};

/** Called when the session ends, so the next sign-in is welcomed again. */
export const forgetWelcome = () => {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
};
