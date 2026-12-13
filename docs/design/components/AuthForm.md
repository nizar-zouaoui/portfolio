# AuthForm

The sign-in, sign-up and new-password cards: a centred form card with an icon, a title, the fields, one full-width submit and a footer line.

## When to use

- Sign in ("Welcome back"), create an account ("Create account"), and choosing a new password after the reset link ("Choose a new password").
- Not for the account profile or other forms in the app (FormLayout).

## The three cards

| Card         | Icon  | Title and sub-line                                                   | Fields                                                                                                                                                                                                                                                                                                 | Submit                      | Footer                                  |
| ------------ | ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- | --------------------------------------- |
| Sign in      | user  | "Welcome back" / "Sign in to your account to continue"               | Email address (placeholder "Enter your email address"), Password ("Enter your password", show / hide)                                                                                                                                                                                                  | "Sign in" ("Signing in...") | "Don't have an account? Sign up here"   |
| Sign up      | users | "Create account" / "Join us today and get started with your account" | Username ("Choose a unique username"), Email address (help "We'll use this email to send important account updates"), Password ("Create a strong password"; help "Must include: uppercase, lowercase, number, and special character"), Confirm password (help "Must match the password entered above") | "Create account"            | "Already have an account? Sign in here" |
| New password | lock  | "Choose a new password"                                              | New password, Repeat new password                                                                                                                                                                                                                                                                      | "Set new password"          | none                                    |

Sign in has the link "Forgot your password?" under the password field, on the right, and the tip box "Sign-in tips:" (Use the email address associated with your account / Password is case-sensitive). Sign up has the tip box "Account creation guidelines:" with four bullets. Direction A's text for the four bullets and the wording of the form-level error ("The email address or password is not correct.") are placeholders: the inventory of today's app did not capture them.

## States

- Field error: under its field, the invalid border and halo (Input, Field).
- Form error: `dn-auth__error`, a line above the fields (error tint ground, edge, alert icon, `role="alert"`), for what the server answered that belongs to no field.
- Submitting: the submit is a Button `is-loading` with its "...ing" label; keep it focusable and the card in place.

## Accessibility

- A `<form>` named by the title (`aria-labelledby`); the title is the `h2` (the page may have its own `h1`). Every field has a label; passwords use `autocomplete="current-password"` or `"new-password"`, the email `autocomplete="email"`.
- The show / hide eye has `aria-label="Show password"` / `"Hide password"` (Input). The forgot link is a plain link.
- After a failed submit, the form error is announced (`role="alert"`) and focus goes to the first invalid field.

## Classes

| Class                                                                                                | Purpose                                                           |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `dn-form dn-auth`                                                                                    | The card (FormLayout), centred, at most 576px                     |
| `dn-form__header dn-form__header--center`, `dn-form__icon`, `dn-form__title`, `dn-form__description` | Header (FormLayout)                                               |
| `dn-auth__body`                                                                                      | The column of fields, link, error, submit and tip box, 24px apart |
| `dn-auth__forgot`                                                                                    | The forgot-password link row                                      |
| `dn-auth__error`                                                                                     | The form-level error line                                         |
| `dn-auth__footer`                                                                                    | The line under a rule: "Don't have an account? Sign up here"      |
| `dn-form__tip`                                                                                       | The tip box (FormLayout)                                          |
| `dn-button dn-button--primary dn-button--lg dn-button--full`                                         | The submit (Button)                                               |

## Tokens

`error`, `error-soft`, `error-border`, `text-muted`, `border`, `radius-12`, `icon-md`, `space-2`, `space-8`, `space-12`, `space-14`, `space-24`, `line`, `weight-semibold`, plus those of FormLayout.
