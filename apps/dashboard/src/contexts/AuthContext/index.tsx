import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { AuthMethods } from "@nizar-repo/auth-types";
import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";
import { ClassicLoginBodyType, UserData } from "@nizar-repo/authenticator";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { APP_NAME, forgetWelcome, Loader, shouldWelcome } from "@nizar-repo/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  rememberClaims,
  setClaimsListener,
  setSessionLostListener,
} from "sdks/sessionRenewal";

import { hasClinicAccess as claimsHaveClinicAccess } from "helpers/clinicAccess";
import generateApiMessage from "helpers/generateApiMessage";

import {
  deleteSession,
  login as loginThroughServer,
  SESSION_STATUS,
  updateSession,
} from "./session-management";

export interface AuthContextType {
  /**
   * What the page may know about the account (user id, email, role and
   * access, practice, expiry), from the Next server's session routes. Never
   * a token: the page holds none. For display only; the APIs decide.
   */
  claims: SessionClaims | null;
  isAuthenticated: boolean;
  /**
   * Whether the signed-in account may use the clinic pages (role GOD, or
   * READ_ALL on PATIENTS). A signed-in account without it waits for an
   * administrator to grant access.
   */
  hasClinicAccess: boolean;
  logout: () => void;
  /** Asks the server for a fresh session (and so a fresh role). */
  refreshSession: () => void;
  login: (props: LoginProps) => void;
  classicLoginLoading: boolean;
  userData: UserData | null;
}

// eslint-disable-next-line react-refresh/only-export-components -- the context and its provider share this module; splitting them is a refactor, not a lint fix.
export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

type LoginProps = {
  authMethod: AuthMethods.CLASSIC;
  data: ClassicLoginBodyType;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [claims, setClaimsState] = useState<SessionClaims | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const hasClinicAccess = claimsHaveClinicAccess(claims);
  /** The claims for the screens, and their access token expiry for the SDKs' renewals. */
  const setClaims = useCallback((next: SessionClaims | null) => {
    rememberClaims(next);
    setClaimsState(next);
  }, []);
  const queryClient = useQueryClient();
  const { toast } = useToastContext();

  const {
    isPending: refreshSessionLoading,
    isSuccess: refreshSessionSuccess,
    data: refreshSessionData,
    dataUpdatedAt: refreshSessionUpdatedAt,
  } = useQuery({
    queryKey: ["refreshSession"],
    queryFn: updateSession,
    refetchOnWindowFocus: false,
  });

  // TanStack Query v5 removed onSuccess from useQuery. This effect runs the
  // former onSuccess logic once per successful fetch: dataUpdatedAt changes on
  // every successful fetch, even when the data is unchanged, which matches
  // when react-query 3 called onSuccess (initial load and every refetch, for
  // example after invalidateQueries on login).
  const [handledSessionAt, setHandledSessionAt] = useState(0);
  useEffect(() => {
    if (!refreshSessionSuccess || refreshSessionUpdatedAt === 0) return;
    const res = refreshSessionData;
    if (res?.sessionStatus === SESSION_STATUS.SESSION_UPDATED) {
      setClaims(res.claims ?? null);
      setUserData(res.userData);
      setIsAuthenticated(true);
      // Once per sign-in, not on every full page load.
      if (shouldWelcome(res.claims?.userId ?? res.userData?.email))
        toast({
          type: "success",
          message: `Welcome to ${APP_NAME}`,
          timer: 2000,
        });
    } else {
      forgetWelcome();
      setClaims(null);
      setUserData(null);
      setIsAuthenticated(false);
      toast({
        type: "warning",
        message: "Please sign in to continue",
        timer: 2000,
      });
    }
    setHandledSessionAt(refreshSessionUpdatedAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per fetch
  }, [refreshSessionUpdatedAt, refreshSessionSuccess]);

  // A 401 that a renewal could not fix (sdks): the session is over.
  useEffect(() => {
    setSessionLostListener(() => {
      setClaims(null);
      setUserData(null);
      setIsAuthenticated(false);
      toast({
        type: "warning",
        message: "Your session has ended. Please sign in again.",
        timer: 3000,
      });
    });
    // A renewal made before or after an API call brings the account as it
    // is now (a new role or practice): the screens follow it.
    setClaimsListener((renewed) => {
      if (renewed) setClaims(renewed);
    });
    return () => {
      setSessionLostListener(() => {});
      setClaimsListener(() => {});
    };
  }, [toast, setClaims]);

  const { mutate: classicLoginMutation, isPending: classicLoginLoading } =
    useMutation({
      // The password goes as typed, over TLS, to the Next server's
      // /api/session, which asks the auth API and keeps the tokens in
      // httpOnly cookies: this page never sees a token.
      mutationFn: ({ data }: LoginProps) =>
        loginThroughServer({ email: data.email, password: data.password }),
      onSuccess: async (res) => {
        setClaims(res.claims);
        setUserData(res.userData);
        setIsAuthenticated(true);
        queryClient.invalidateQueries({ queryKey: ["refreshSession"] });
      },
      onError: (error) => {
        toast({
          type: "error",
          message: generateApiMessage(error),
          timer: 2000,
        });
      },
    });

  const logout = useCallback(async () => {
    await deleteSession();
    forgetWelcome();
    setClaims(null);
    setUserData(null);
    setIsAuthenticated(false);
    queryClient.removeQueries({ queryKey: ["refreshSession"] });
  }, [queryClient]);

  const refreshSession = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["refreshSession"] });
  }, [queryClient]);

  const login = useCallback(
    (props: LoginProps) => {
      classicLoginMutation(props);
    },
    [classicLoginMutation]
  );

  const value = useMemo(
    () => ({
      claims,
      isAuthenticated,
      hasClinicAccess,
      logout,
      refreshSession,
      login,
      classicLoginLoading,
      userData,
    }),
    [
      claims,
      isAuthenticated,
      hasClinicAccess,
      logout,
      refreshSession,
      login,
      classicLoginLoading,
      userData,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {/* Children wait until the first session result has been applied to
          the state above, as they did when onSuccess ran before render. */}
      {!refreshSessionLoading &&
      refreshSessionSuccess &&
      handledSessionAt !== 0 ? (
        children
      ) : (
        <Loader />
      )}
    </AuthContext.Provider>
  );
};
