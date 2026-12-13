# PageMessage

A page, or a whole card, that is one message: something was not found, cannot be opened, is waiting, did not work, or is done, with the way on.

## When to use

- Patient site: "Doctor not found"; the states of `/confirm-email` ("Check your inbox", "Your email address is confirmed", "This link did not work"), `/reset-password` ("Your password has been changed", "This link did not work", "Open the link from your email"), `/forgot-password` after sending ("Check your inbox"); the `/book` cards ("This booking link is not valid", "This dentist is not available for online booking any more."); "Your appointment is booked"; the states of `/application` (under review, approved, rejected, could not be loaded).
- Dashboard: "Waiting for access", "No access", "No practice", "Application not found", and a page that could not be loaded ("The practice could not be loaded.").
- Not for an empty list (EmptyState), a message beside content that stays (Notice), or news that fades (Toast).

## Variants

| Tone                | Class                 | Use                             | Example                                                                |
| ------------------- | --------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| Default (teal disc) | none                  | A neutral page                  | "Doctor not found", "Check your inbox"                                 |
| Success             | `dn-message--success` | An ending that worked           | "Your password has been changed", "Your appointment is booked"         |
| Warning             | `dn-message--warning` | Waiting for someone else        | "Waiting for access", "Your application is under review"               |
| Error               | `dn-message--error`   | A failure or a refusal          | "This link did not work", "No access", "Your application was rejected" |
| Info                | `dn-message--info`    | A plain fact with nothing to do | "No practice"                                                          |

Forms: the card (default, at most 576px, centred), `dn-message--plain` (no frame: inside a Card, a Dialog or a dashboard page that already has one), `dn-message--start` (left aligned, 48px disc: a status at the top of a page that goes on below it, such as a rejected application followed by its form).

Optional parts: `dn-message__details` (a `<dl>` of Card rows: Dentist, Practice, Reason, Time, Price), `dn-message__quote` (someone else's words: "Reason given by the administrator:"), `dn-message__actions`, `dn-message__status` (the answer of an action on this page, `role="status"`: "If there is an address to confirm, a new link is on its way. Check your inbox."), `dn-message__foot` (small print: "You can cancel it online until Wed 16 Dec 2026, 10:00.").

## States

No interactive state of its own. Its buttons have the Button states; a busy one uses `is-loading` ("Sending...", "Opening...").

## Phone

The card is a size container. Under 400px of inner width the disc is 48px and the actions stack full width at 48px, main action on top. On a window under 600px the card pads 32px 20px.

## Content

- Title: what is true now, in a few words: "Waiting for access", "This link did not work". The page's `h1` when the message is the page ("Doctor not found", "No access"); an `h2` under the page's own `h1` ("Your email address" > "This link did not work").
- Text: the product's sentence, verbatim where the product shows server text ("This link does not work any more. It may have been used already, have expired, or have been replaced by a newer one. You can ask for a new link.").
- Actions: one main action that moves on ("Search for a dentist", "Sign in", "My appointments", "Try again"); a second one only where the product has it ("Check again" beside "Sign out"). Leave them out when there is nothing to do ("No practice").
- Pick the tone from what happened, not to decorate: a not-found page is not an error the user made.

## Accessibility

- A `<section>` labelled by its title. The disc is decorative (`aria-hidden="true"`); the title says the tone.
- A message that replaces content after an action (a failed link, the booking done) moves focus to its title or is announced with `role="status"` / `role="alert"` on the section. A page that opens on it needs neither.
- The quote is a `<figure>` with a `<figcaption>` and a `<blockquote>`.

## Classes

| Class                                                   | Purpose                                   |
| ------------------------------------------------------- | ----------------------------------------- |
| `dn-message`                                            | The card, centred column                  |
| `dn-message--success`, `--warning`, `--error`, `--info` | Tone of the disc                          |
| `dn-message--plain`, `dn-message--start`                | No frame; left aligned                    |
| `dn-message__icon`, `__body`, `__title`, `__text`       | Disc and words                            |
| `dn-message__details`                                   | Holds `dn-card__row` / `__term` / `__def` |
| `dn-message__quote`, `__quote-label`                    | Quoted reason                             |
| `dn-message__actions`, `__status`, `__foot`             | Way on, its answer, small print           |

## Tokens

`surface`, `surface-muted`, `border`, `shadow-1`, `radius-12`, `radius-14`, `radius-full`, `content-form`, `primary-soft`, `primary-text`, `success`, `success-soft`, `warning`, `warning-soft`, `error`, `error-soft`, `info`, `info-soft`, `text`, `text-muted`, `text-subtle`, `icon-2xl`, `icon-3xl`, `control-lg`, `line`, `space-4`, `space-8`, `space-12`, `space-14`, `space-16`, `space-20`, `space-24`, `space-32`, `space-40`, `space-48`, `space-64`, `weight-semibold`, `weight-bold`, `font-sans`. It builds on Button and Card rows.
