"use client";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { AuthMethods } from "@nizar-repo/auth-types";
import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";
import {
  ClassicLoginBodyType,
  ClassicSignUpBodyType,
  UserData,
} from "@nizar-repo/authenticator";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { APP_NAME, forgetWelcome, Loader, shouldWelcome } from "@nizar-repo/ui";
import {
  UseMutateFunction,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useRouter } from "next/navigation";

import { useAuthStatus } from "hooks/useAuthStatus";
import { saveDraft, sendApplication } from "helpers/applicationClient";
import { ApplicationBody, toApplicationInput } from "helpers/applications";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";
import generateApiMessage from "helpers/generateApiMessage";
import { returnPathFromLocation } from "helpers/returnPath";
import { withReturnPath } from "helpers/returnPath";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";
import { RenewedSession, renewSessionOnce, SESSION_RENEWED_EVENT } from "helpers/sessionFetch";

import {
  deleteSession,
  login as loginThroughServer,
  SignInAnswer,
  signUp as signUpThroughServer,
  updateSession,
} from "./sessionHandlers";

interface AuthContextType {
  isAuthenticated: boolean;
  /**
   * What the page may know about the signed-in account (never a token), as
   * of the last login, sign-up or renewal; null when signed out or unknown.
   */
  claims: SessionClaims | null;
  /**
   * Renews the session once (shared with every other caller at that
   * moment), so the claims are current: for example after the address was
   * confirmed in another tab. Resolves with whether it renewed.
   */
  refreshSession: () => Promise<boolean>;
  logout: () => void;
  login: (props: LoginProps) => void;
  classicLoginLoading: boolean;
  /**
   * Why the last login was refused (a SignInError with the route's status
   * and answer), until the next try; null otherwise.
   */
  loginError?: Error | null;
  userData: UserData | null;
  classicSignUp: UseMutateFunction<
    SignInAnswer,
    unknown,
    SignUpVariables,
    unknown
  >;
  classicSignUpLoading: boolean;
  /** Why the last sign-up was refused, until the next try; null otherwise. */
  signUpError?: Error | null;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

/**
 * The session's claims where an AuthProvider exists, else null: for parts
 * that only adapt what they show (they also render outside one).
 */
export const useSessionClaims = (): SessionClaims | null =>
  useContext(AuthContext)?.claims ?? null;

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

/**
 * What the sign-up page submits: the account, and for a dentist the
 * application to send once the account exists. Only username, email and the
 * password (as typed, over TLS) go to the sign-up call; the application goes
 * to the practices API afterwards, with the new session.
 */
export type SignUpVariables = ClassicSignUpBodyType & {
  application?: ApplicationBody;
};

type LoginProps = {
  authMethod: AuthMethods.CLASSIC;
  data: ClassicLoginBodyType;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [claims, setClaims] = useState<SessionClaims | null>(null);
  const isAuthenticated = useAuthStatus(); // Use hook instead of state
  const queryClient = useQueryClient();
  const { toast } = useToastContext();

  const {
    isPending: sessionLoading,
    status: sessionStatus,
    data: sessionData,
    error: sessionError,
    dataUpdatedAt: sessionUpdatedAt,
    errorUpdatedAt: sessionErrorUpdatedAt,
  } = useQuery({
    queryKey: ["refreshSession"],
    queryFn: updateSession,
    refetchOnWindowFocus: false,
  });

  // TanStack Query v5 removed onSuccess/onError from useQuery. These effects
  // run the former callbacks once per settled fetch: dataUpdatedAt changes on
  // every successful fetch (even with unchanged data) and errorUpdatedAt on
  // every failed one, which is when react-query 3 called them (initial load
  // and every refetch, for example after invalidateQueries on login).
  const [sessionHandled, setSessionHandled] = useState(false);
  useEffect(() => {
    if (sessionUpdatedAt === 0) return;
    const res = sessionData;
    if (res?.sessionStatus === SESSION_STATUS.SESSION_UPDATED) {
      setUserData(res.userData);
      setClaims(res.claims ?? null);
      // Once per sign-in, not on every full page load.
      if (shouldWelcome(res.claims?.userId ?? res.userData?.email))
        toast({
          type: "success",
          message: `Welcome to ${APP_NAME}`,
          timer: 2000,
        });
    } else {
      forgetWelcome();
      setUserData(null);
      setClaims(null);
    }
    setSessionHandled(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per fetch
  }, [sessionUpdatedAt]);
  useEffect(() => {
    if (sessionErrorUpdatedAt === 0 || sessionStatus !== "error") return;
    toast({
      type: "error",
      message: generateApiMessage(sessionError),
      timer: 2000,
    });
    setSessionHandled(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per fetch
  }, [sessionErrorUpdatedAt]);
  const router = useRouter();

  // A renewal made anywhere on the page (helpers/sessionFetch) brings the
  // claims as they are now, for example a confirmed address.
  useEffect(() => {
    const onRenewed = (event: Event) => {
      const detail = (event as CustomEvent<RenewedSession>).detail;
      if (detail?.userData) setUserData(detail.userData);
      setClaims((detail?.claims as SessionClaims | null | undefined) ?? null);
    };
    window.addEventListener(SESSION_RENEWED_EVENT, onRenewed);
    return () => window.removeEventListener(SESSION_RENEWED_EVENT, onRenewed);
  }, []);
  const refreshSession = useCallback(() => renewSessionOnce(), []);

  const {
    mutate: classicLoginMutation,
    isPending: classicLoginLoading,
    error: loginError,
  } = useMutation({
      // The password goes as typed, over TLS, to this app's server, which
      // asks the auth API and keeps the tokens in httpOnly cookies: the page
      // never sees a token.
      mutationFn: (data: ClassicLoginBodyType) =>
        loginThroughServer({ email: data.email, password: data.password }),
      onSuccess: async (res) => {
        setUserData(res.userData);
        setClaims(res.claims);
        queryClient.invalidateQueries({ queryKey: ["refreshSession"] });
        // Back to where the visitor was sent from (?next=, same-site only).
        router.push(returnPathFromLocation() ?? "/");
      },
      // A refusal is shown inside the form (Components/Auth/authErrors), not as a toast.
    });
  const login = useCallback(
    ({ authMethod, data }: LoginProps) => {
      switch (authMethod) {
        case AuthMethods.CLASSIC:
          classicLoginMutation(data);
          break;
      }
    },
    [classicLoginMutation]
  );

  const {
    mutate: classicSignUpMutation,
    isPending: classicSignUpLoading,
    error: signUpError,
  } = useMutation({
      mutationFn: (data: SignUpVariables) =>
        signUpThroughServer({
          username: data.username,
          email: data.email,
          password: data.password,
        }),
      onSuccess: async (res, variables) => {
        setUserData(res.userData);
        setClaims(res.claims);
        queryClient.invalidateQueries({ queryKey: ["refreshSession"] });
        const confirmed = res.claims?.emailConfirmed === true;
        if (!variables.application) {
          const back = returnPathFromLocation();
          // A new account: check your inbox first (the page lets the
          // visitor go on where they were heading).
          if (!confirmed) {
            router.push(back ? withReturnPath("/confirm-email", back) : "/confirm-email");
            return;
          }
          router.push(back ?? "/");
          return;
        }
        // A dentist whose address is not confirmed yet cannot apply (A32):
        // the application waits on the application page, pre-filled, next
        // to the request to confirm the address.
        if (!confirmed) {
          saveDraft({
            values: toApplicationInput(variables.application),
            message: EMAIL_NOT_CONFIRMED_MESSAGE,
          });
          router.push("/application");
          return;
        }
        // A dentist: the account exists and the session is set, so the
        // application goes through /api/application with the session's
        // cookie. If it fails, the application page shows it pre-filled
        // with the reason, to send again.
        const sent = await sendApplication(variables.application);
        if (!sent.ok)
          saveDraft({
            values: toApplicationInput(variables.application),
            message: sent.message,
          });
        router.push("/application");
      },
      // A refusal is shown inside the form (Components/Auth/authErrors), not as a toast.
    });

  const logout = useCallback(async () => {
    await deleteSession();
    forgetWelcome();
    setUserData(null);
    setClaims(null);
    queryClient.removeQueries({ queryKey: ["refreshSession"] });
    router.push("/");
  }, [queryClient, router]);

  const value = useMemo(
    () => ({
      isAuthenticated,
      claims,
      refreshSession,
      logout,
      login,
      classicLoginLoading,
      classicSignUp: classicSignUpMutation,
      classicSignUpLoading,
      loginError,
      signUpError,
      userData,
    }),
    [
      loginError,
      signUpError,
      claims,
      refreshSession,
      isAuthenticated,
      logout,
      login,
      classicLoginLoading,
      classicSignUpMutation,
      classicSignUpLoading,
      userData,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {/* Children wait until the first session result has been applied to
          the state above, as they did when onSuccess ran before render. */}
      {!sessionLoading && sessionHandled ? children : <Loader />}
    </AuthContext.Provider>
  );
};
