// The AuthForm gallery: compared with docs/design/previews/AuthForm.html by
// the ui package's harness (see gallery.test.tsx next to it). The plain
// cards are the real forms; the cards with typed values and errors are drawn
// with AuthForm and the field parts, as a static render cannot type.
import { Button, describedBy, Field, TextField } from "@nizar-repo/ui";
import type { Gallery } from "@nizar-repo/ui/src/gallery/types";

import AuthForm, { type AuthTips } from "../AuthForm";
import LoginForm from "../LoginForm";
import NewPasswordForm from "../NewPasswordForm";
import SignUpForm from "../SignUpForm";

const noop = () => {};
/** The preview's placeholder link target. */
const HASH = "#";

/** The email control of the n-th field: the real forms add phone keyboard attributes to it. */
const emailInput = (field: number) =>
  `form.dn-form > div.dn-auth__body[0] > div.dn-fields[0] > div.dn-field[${field}] > div.dn-input[0] > input.dn-input__control[0]`;
const KEYBOARD_REASON =
  "The email field keeps today's autocapitalize=\"none\", autocorrect=\"off\" and spellcheck=\"false\", so a phone keyboard does not capitalise or correct the address; the preview leaves them out.";

/** The preview's sign-in tips (two lines; the patient site's board adds a third). */
const PREVIEW_SIGN_IN_TIPS: AuthTips = {
  title: "Sign-in tips:",
  items: ["Use the email address associated with your account", "Password is case-sensitive"],
};

/** The preview's sign-up tips (Direction A's placeholders; the boards keep today's four). */
const PREVIEW_SIGN_UP_TIPS: AuthTips = {
  title: "Account creation guidelines:",
  items: [
    "Pick a username that is not taken yet",
    "Use an email address you can read: we send a confirmation link",
    "Make the password long, with uppercase, lowercase, a number and a special character",
    "Type the password twice so a slip is caught",
  ],
};

const signUpHere = (
  <>
    Don&apos;t have an account? <a href={HASH}>Sign up here</a>
  </>
);

/** The sign-in card with typed values, drawn from the parts. */
const SignInDrawn = ({ id, error, emailError, email, loading = false }: {
  id: string;
  error?: string;
  emailError?: string;
  email: string;
  loading?: boolean;
}) => (
  <AuthForm
    titleId={`${id}-t`}
    icon="user"
    title="Welcome back"
    description="Sign in to your account to continue"
    error={error}
    forgot={<a href={HASH}>Forgot your password?</a>}
    submit={
      <Button type={loading ? "button" : "submit"} size="lg" full loading={loading} loadingLabel="Signing in...">
        Sign in
      </Button>
    }
    tips={PREVIEW_SIGN_IN_TIPS}
    footer={signUpHere}
  >
    <Field id={`${id}-e`} label="Email address" required error={emailError}>
      <TextField
        id={`${id}-e`}
        type="email"
        icon="mail"
        value={email}
        onChange={noop}
        placeholder="Enter your email address"
        aria-describedby={describedBy(`${id}-e`, { error: emailError })}
        aria-required
        invalid={Boolean(emailError)}
        autoComplete="email"
      />
    </Field>
    <Field id={`${id}-p`} label="Password" required>
      <TextField
        id={`${id}-p`}
        type="password"
        icon="lock"
        value="secret-pass"
        onChange={noop}
        placeholder="Enter your password"
        aria-required
        autoComplete="current-password"
      />
    </Field>
  </AuthForm>
);

const signIn = (
  <LoginForm loading={false} onSubmit={noop} forgotPasswordHref={HASH} tips={PREVIEW_SIGN_IN_TIPS} footer={signUpHere} />
);
const signInError = (
  <SignInDrawn
    id="as2"
    error="The email address or password is not correct."
    emailError="Enter a valid email address"
    email="leila.trabelsi@example"
  />
);
const newPassword = <NewPasswordForm onSubmit={noop} />;

export const gallery: Gallery = {
  root: "dn-auth",
  items: [
    signIn,
    signInError,
    // Submitting
    <SignInDrawn id="as3" email="leila.trabelsi@example.test" loading />,
    <SignUpForm
      loading={false}
      onSubmit={noop}
      tips={PREVIEW_SIGN_UP_TIPS}
      footer={
        <>
          Already have an account? <a href={HASH}>Sign in here</a>
        </>
      }
    />,
    newPassword,
    // Dark theme
    signInError,
    newPassword,
  ],
  exceptions: [
    { index: 0, reason: KEYBOARD_REASON, allow: [emailInput(0)] },
    { index: 3, reason: KEYBOARD_REASON, allow: [emailInput(1)] },
  ],
};
