/**
 * Get authentication status from client-readable cookie (client-side only)
 * @returns boolean - true if status cookie indicates authenticated
 */
export const getClientAuthStatus = (): boolean => {
  if (typeof window === "undefined") return false;

  try {
    const cookies = document.cookie.split(";");
    const authStatus = cookies.find((cookie) =>
      cookie.trim().startsWith("AUTH_STATUS=")
    );

    return authStatus?.includes("authenticated") || false;
  } catch (error) {
    return false;
  }
};

/**
 * Client-side session check based on the client-readable auth status cookie
 * @returns boolean - true if session appears valid
 */
export const hasValidClientSession = (): boolean => getClientAuthStatus();
