import { ClassicSignUpBodyType } from "@nizar-repo/authenticator";
import { useAuth } from "Contexts/AuthContext";

import { ApplicationInput, toApplicationBody } from "helpers/applications";

/** Which path of the sign-up page was chosen; the server never learns it. */
export type AccountKind = "patient" | "dentist";

const useClassicSignUp = (kind: AccountKind = "patient") => {
  const { classicSignUp, classicSignUpLoading, signUpError } = useAuth();
  const onSubmit = async (data: ClassicSignUpBodyType) => {
    if (kind === "patient") return classicSignUp(data);
    // The dentist's form also holds the practice fields.
    const { username, email, password, verifyPassword, ...practice } =
      data as ClassicSignUpBodyType & ApplicationInput;
    return classicSignUp({
      username,
      email,
      password,
      verifyPassword,
      application: toApplicationBody(practice as ApplicationInput),
    });
  };
  return {
    onSubmit,
    loading: classicSignUpLoading,
    /** Why the last try was refused, until the next one. */
    error: signUpError,
  };
};

export default useClassicSignUp;
