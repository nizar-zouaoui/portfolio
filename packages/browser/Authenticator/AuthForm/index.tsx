import React, { useId } from "react";

import { Fields, Form, FormHeader, FormTip, Icon, type IconName } from "@nizar-repo/ui";

/** A tip box: its title and its lines ("Sign-in tips:"). */
export type AuthTips = { title: React.ReactNode; items: readonly React.ReactNode[] };

export type AuthFormProps = Omit<React.FormHTMLAttributes<HTMLFormElement>, "title"> & {
  /** The card's title, an h2 that names the form ("Welcome back"). */
  title: React.ReactNode;
  /** The title's id (default: a generated one). */
  titleId?: string;
  /** The line under the title ("Sign in to your account to continue"). */
  description?: React.ReactNode;
  /** The icon of the tile above the title (user, users, lock). */
  icon?: IconName;
  /**
   * The form's message line above the fields (`dn-auth__error`,
   * `role="alert"`): what the server answered that belongs to no field
   * ("The email address or password is not correct.").
   */
  error?: React.ReactNode;
  /** The fields (Input), stacked 24px apart. */
  children: React.ReactNode;
  /** The row under the fields, on the right: the "Forgot your password?" link. */
  forgot?: React.ReactNode;
  /** The full-width submit button. */
  submit: React.ReactNode;
  /** The tip box under the submit. */
  tips?: AuthTips;
  /** The line under a rule at the bottom: "Don't have an account? <a>Sign up here</a>". */
  footer?: React.ReactNode;
};

/**
 * The sign-in, sign-up and new-password card (`dn-form dn-auth`): the icon
 * tile, the title and its line, the message line, the fields, the forgot
 * link, the submit, the tip box and the footer line.
 */
const AuthForm = React.forwardRef<HTMLFormElement, AuthFormProps>(
  ({ title, titleId: givenTitleId, description, icon, error, children, forgot, submit, tips, footer, className, ...rest }, ref) => {
    const autoId = useId();
    const titleId = givenTitleId ?? `${autoId}-title`;
    return (
      <Form ref={ref} titleId={titleId} className={["dn-auth", className].filter(Boolean).join(" ")} {...rest}>
        <FormHeader center icon={icon} title={title} titleId={titleId} description={description} />
        <div className="dn-auth__body">
          {error !== undefined && error !== null && error !== false && error !== "" && (
            <p className="dn-auth__error" role="alert">
              <Icon name="alert" />
              <span>{error}</span>
            </p>
          )}
          <Fields>{children}</Fields>
          {forgot && <p className="dn-auth__forgot">{forgot}</p>}
          {submit}
          {tips && <FormTip title={tips.title} items={tips.items} />}
        </div>
        {footer && <p className="dn-auth__footer">{footer}</p>}
      </Form>
    );
  },
);
AuthForm.displayName = "AuthForm";

export default AuthForm;
