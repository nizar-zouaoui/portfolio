import { AuthMethods } from "@nizar-repo/auth-types";
import { ClassicLoginBodyType } from "@nizar-repo/authenticator";
import useAuth from "contexts/AuthContext/useAuth";

const useClassicLogin = () => {
  const { login, classicLoginLoading, loginError } = useAuth();
  const onSubmit = (data: ClassicLoginBodyType) =>
    login({ authMethod: AuthMethods.CLASSIC, data });
  return {
    onSubmit,
    loading: classicLoginLoading,
    /** The form's message line: why signing in did not work. */
    error: loginError ?? null,
  };
};

export default useClassicLogin;
