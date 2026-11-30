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
import {
  ClassicLoginBodyType,
  ClassicSignUpBodyType,
  UserData,
} from "@nizar-repo/authenticator";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { APP_NAME, Loader } from "@nizar-repo/ui";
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
import generateApiMessage from "helpers/generateApiMessage";
import { returnPathFromLocation } from "helpers/returnPath";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";

import { createSession, deleteSession, updateSession } from "./sessionHandlers";
import Api from "../../sdks";

interface AuthContextType {
  isAuthenticated: boolean;
  logout: () => void;
  login: (props: LoginProps) => void;
  classicLoginLoading: boolean;
  userData: UserData | null;
  classicSignUp: UseMutateFunction<
    {
      accessToken: string;
      email: string;
      username: string;
    },
    unknown,
    SignUpVariables,
    unknown
  >;
  classicSignUpLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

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
 * password digest go to the sign-up call; the application goes to the
 * practices API afterwards, with the new session.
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
      toast({
        type: "success",
        message: `Welcome to ${APP_NAME}`,
        timer: 2000,
      });
    } else {
      setUserData(null);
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

  const { mutate: classicLoginMutation, isPending: classicLoginLoading } =
    useMutation({
      mutationFn: async (data: ClassicLoginBodyType) => {
        return Api.authSDK.classicSignIn({
          body: {
            ...data,
            password: await hashPassword(data.password),
          },
        });
      },
      onSuccess: async (res) => {
        await createSession(res.accessToken);
        setUserData({
          email: res.email,
          username: res.username,
        });
        queryClient.invalidateQueries({ queryKey: ["refreshSession"] });
        // Back to where the visitor was sent from (?next=, same-site only).
        router.push(returnPathFromLocation() ?? "/");
      },
      onError: (error) => {
        toast({
          type: "error",
          message: generateApiMessage(error),
          timer: 2000,
        });
      },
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

  const { mutate: classicSignUpMutation, isPending: classicSignUpLoading } =
    useMutation({
      mutationFn: async (data: SignUpVariables) => {
        return Api.authSDK.classicSignUp({
          body: {
            username: data.username,
            email: data.email,
            password: await hashPassword(data.password),
          },
        });
      },
      onSuccess: async (res, variables) => {
        await createSession(res.accessToken);
        setUserData({
          email: res.email,
          username: res.username,
        });
        queryClient.invalidateQueries({ queryKey: ["refreshSession"] });
        if (!variables.application) {
          router.push(returnPathFromLocation() ?? "/");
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
    setUserData(null);
    queryClient.removeQueries({ queryKey: ["refreshSession"] });
    router.push("/");
  }, [queryClient, router]);

  const value = useMemo(
    () => ({
      isAuthenticated,
      logout,
      login,
      classicLoginLoading,
      classicSignUp: classicSignUpMutation,
      classicSignUpLoading,
      userData,
    }),
    [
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

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);

  const hashBuffer = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
