import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { AuthMethods } from "@nizar-repo/auth-types";
import { ClassicLoginBodyType, UserData } from "@nizar-repo/authenticator";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { APP_NAME, Loader } from "@nizar-repo/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Api, { updateApiToken } from "sdks";
import { setSessionLostListener } from "sdks/sessionRenewal";

import { tokenHasClinicAccess } from "helpers/clinicAccess";
import generateApiMessage from "helpers/generateApiMessage";

import {
  createSession,
  deleteSession,
  getCookie,
  SESSION_STATUS,
  updateSession,
} from "./session-management";

export interface AuthContextType {
  token: string | null;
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
  const [token, setToken] = useState<string | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [hasClinicAccess, setHasClinicAccess] = useState<boolean>(false);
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
      updateApiToken(); // Update the API SDK with the refreshed token
      // The readable API_TOKEN cookie holds the same JWT as the httpOnly one.
      const refreshedToken = getCookie("API_TOKEN");
      setToken(refreshedToken);
      setHasClinicAccess(tokenHasClinicAccess(refreshedToken));
      setUserData(res.userData);
      setIsAuthenticated(true);
      toast({
        type: "success",
        message: `Welcome to ${APP_NAME}`,
        timer: 2000,
      });
    } else {
      setToken(null);
      setUserData(null);
      setIsAuthenticated(false);
      setHasClinicAccess(false);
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
      setToken(null);
      setUserData(null);
      setIsAuthenticated(false);
      setHasClinicAccess(false);
      toast({
        type: "warning",
        message: "Your session has ended. Please sign in again.",
        timer: 3000,
      });
    });
    return () => setSessionLostListener(() => {});
  }, [toast]);

  const { mutate: classicLoginMutation, isPending: classicLoginLoading } =
    useMutation({
      // The password goes as typed, over TLS: the auth API hashes it.
      mutationFn: async ({ data }: LoginProps) => {
        const tokens = await Api.authSDK.classicSignIn({ body: data });
        // /api/session keeps the tokens in cookies (the refresh token in an
        // httpOnly one); without it there is no session to renew.
        if (!(await createSession(tokens)))
          throw new Error("The session could not be started. Please try again.");
        return tokens;
      },
      onSuccess: async (res) => {
        updateApiToken(); // Update the API SDK with the new token
        setToken(res.accessToken);
        setHasClinicAccess(tokenHasClinicAccess(res.accessToken));
        setUserData({
          email: res.email,
          username: res.username,
        });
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
    setToken(null);
    setUserData(null);
    setIsAuthenticated(false);
    setHasClinicAccess(false);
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
      token,
      isAuthenticated,
      hasClinicAccess,
      logout,
      refreshSession,
      login,
      classicLoginLoading,
      userData,
    }),
    [
      token,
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
