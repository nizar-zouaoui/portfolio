# Flows

Every journey of Dentini as it was designed and approved: each flow from its first step to its last, the branches under each step (a failure, another state, another ending), the other messages that appear in the same place of the same screen, and the proposals (new ideas the owner accepted, each with what it needs in code). Build a page so that every step and branch listed for it works as described here.

How to read it:

- A **step** is a screen on the main path, in order. Its id is the flow's step number (`03`, or `03.2` for a step added between two others).
- A **branch** hangs under its step: `failure` (something went wrong), `state` (empty, loading, a variant, a role) or `other ending` (another way the flow can end). Its id is the step number and a letter (`04a`).
- **Same screen, other messages** lists cases that look exactly like the board above them with another sentence in the same place. They were not drawn separately; the code must still show each one, with the exact wording given. Numbers such as `F5` or `Flow 3 step 5` refer to the map of today's app made before the design.
- **Boards** names the designs of that screen (desktop 1440 wide, phone 390 wide, some also dark). They were drawn in a design tool outside the repo; the names are kept so a design can be found and cited.
- **Sends** names the email templates the app sends at that step.
- **Proposal**: a new idea marked on the board. The flow is complete without it, but the owner chose to build all of them; one that needs new server work (a new endpoint, a new field) is not built: it is listed with what it would need.

Flows: [f00 Arriving](#f00-arriving), [f01 Sign up and confirm the email address](#f01-sign-up-and-confirm-the-email-address), [f02 Sign in, forgot and reset password](#f02-sign-in-forgot-and-reset-password), [f03 Book an appointment](#f03-book-an-appointment), [f04 My appointments](#f04-my-appointments), [f05 Profile](#f05-profile), [f06 Apply as a dentist](#f06-apply-as-a-dentist), [f07 Dashboard: getting in](#f07-dashboard-getting-in), [f08 Patients](#f08-patients), [f09 One patient's appointments](#f09-one-patients-appointments), [f10 Acts](#f10-acts), [f11 Online bookings](#f11-online-bookings), [f12 Calendar](#f12-calendar), [f13 Practice set-up](#f13-practice-set-up), [f14 Applications](#f14-applications), [f15 All practices](#f15-all-practices), [em Emails](#em-emails).

## f00 Arriving

Anyone arriving on Dentini: the landing page signed out and signed in, the navbar's account menu and phone sheet, About us, and the page for an unknown address. Every link leads to the entry board of the next flow.

### f00-01 Landing page

- Boards: `f00-01-landing` (desktop, phone, desktop dark)
- Proposal: Hero buttons lead straight on: "I am a patient" to Find a dentist and "I am a dentist" to sign-up (signed out), the application (signed-in patient) or the dashboard (dentist). Today they scroll to the page's own sections. Code: change the two hrefs by session and role. A footer on every patient page (the system's Footer; the app has none today). Signed in, its links follow the account: no Sign in, and the dentist link goes to the application or the dashboard. Code: one shared component in both layouts.

#### f00-01a Signed in as a patient (state)

- Boards: `f00-01a-landing-signed-in` (desktop, phone)
- Proposal: For a signed-in patient the dentist card offers "Apply as a dentist" (to the application) instead of "Sign up as a dentist" and "Sign in", which redirect away when signed in. New wording in the card. Code: pick the card by session, data the page already has. Hero buttons lead straight on: "I am a patient" to Find a dentist and "I am a dentist" to sign-up (signed out), the application (signed-in patient) or the dashboard (dentist). Today they scroll to the page's own sections. Code: change the two hrefs by session and role.

#### f00-01b Account menu open (patient) (state)

- Boards: `f00-01b-account-menu-open` (desktop); `f00-01b-menu-sheet-open` (phone)

#### f00-01c Signed in as a dentist, menu open (state)

- Boards: `f00-01c-landing-dentist` (desktop, phone)
- Proposal: For a dentist or administrator the dentist card becomes "Your practice is on Dentini" with "Open the dashboard". New wording. Code: the same role check DashboardLink already makes.

#### f00-01d Menu sheet open, signed out (state)

- Boards: `f00-01d-menu-sheet-signed-out` (phone)

### f00-02 About us

- Boards: `f00-02-about-us` (desktop, phone)
- Proposal: About us rewritten for patients first and dentists second (today it speaks to clinic staff). All text on this page is new wording. Code: replace the page's copy and sections; no data needed.

### f00-03 Page not found

- Boards: `f00-03-page-not-found` (desktop, phone)
- Proposal: A Dentini page for an unknown address, with the navbar, a sentence and two ways on. Today the app shows the framework's bare 404 text. Code: add app/not-found.tsx in the client.

## f01 Sign up and confirm the email address

A visitor chooses patient or dentist, signs up (Nadia Ferchichi as a patient, Omar Zouari as a dentist), checks the inbox and opens the confirmation link; a dentist goes on to the application.

### f01-01 Choose who you are

- Boards: `f01-01-sign-up` (desktop, phone)
- Proposal: The line under the page title says who the page is for. Today a patient reads "Sign in to access your clinic dashboard". Code: new strings on the two pages.

### f01-02 Fill in the form (patient)

- Boards: `f01-02-patient-form` (desktop, desktop dark, phone, phone dark)
- Proposal: The line under the page title says who the page is for. Today a patient reads "Sign in to access your clinic dashboard". Code: new strings on the two pages.

#### f01-02a Mistakes in the form (failure)

- Boards: `f01-02a-form-mistakes` (desktop, phone)
- Proposal: Sign-in and sign-up errors show inside the form, in plain words, with the field marked, instead of a 2-second toast with the server's raw text. Code: show the result of the mutation in the form's error slot (LoginForm's root.submit exists and never fires today) and map the answers to these sentences.
- Same screen, other messages:
  - F1: Username must not exceed 30 characters / Username can only contain letters, numbers, underscores, and hyphens / Username is required
  - F1: Email address is required / Email address is too long
  - F1: Password is required / Password must be at least 8 characters long / Password must contain at least one lowercase letter / one number / one special character
  - F1: Please confirm your password
  - F1, dentist fields (see f01-02c): Practice name is required / City is required / Licence number is required / {label} must not exceed N characters / Enter a phone number: 3 to 30 digits, spaces and + ( ) - .
  - F3: Unprocessable Entity with 'Invalid email', 'Invalid password', 'Invalid username' lines: shown under the field named, in the sentences of F1 (proposal)

#### f01-02b Email address already has an account (failure)

- Boards: `f01-02b-email-in-use` (desktop, phone)
- Proposal: An email address that already has an account says so under the email field, with a Sign in link, instead of the toast "Duplicate keys" and "email: Please provide another value...". Code: map the 400 duplicate-keys answer (fields.email) to this sentence in the sign-up handler.
- Same screen, other messages:
  - F2 (today): toast 'Duplicate keys' with the line 'email: Please provide another value for email, because it's already in use and it's a unique prop!'
  - F2 variant, unsure in the code: a username that is taken would be marked the same way, under Username: 'This username is taken. Choose another one.' (proposal)
  - F4: Too many attempts. Try again in N minutes. (a rate limit of 10 sign-ups an hour) shows as the form-level line of AuthForm above the fields, as on f02-01b
  - F5: Signing in is not possible right now. Please try again in a moment. (502), same line
  - F6: Request refused: cross-site request check failed / Request body must be JSON, same line, in plain words ('Something went wrong. Please try again.')
  - F7: Something went wrong / Signing in did not work, same line
  - F8 (dentist, address already confirmed): 'Your account was created, but your application could not be sent: {message} Check the details and send it again.' on the application page, see f06-01c

#### f01-02c Signing up as a dentist (state)

- Boards: `f01-02c-dentist-form` (desktop, phone)
- Proposal: The line under the page title says who the page is for. Today a patient reads "Sign in to access your clinic dashboard". Code: new strings on the two pages.

### f01-03 Check your inbox

- Boards: `f01-03-check-your-inbox` (desktop, phone)
- Sends: `email-confirmation`
- Same screen, other messages:
  - F12 (resend, success): 'If there is an address to confirm, a new link is on its way. Check your inbox.' under the buttons, in the card (the same text when the address is already confirmed, F13). The email is sent again.
  - F12 (resend, failures, same place): Too many attempts. Try again in N minutes. / Sign in to ask for a new link / The service could not be reached. Please try again. / The request could not be sent: check your connection and try again.
  - No token, signed in, address already confirmed: 'Your email address is confirmed.' with the Find a dentist (or Continue) link
  - No token, signed out: 'Open the link from the email we sent you to confirm your address. To ask for a new link, sign in.'

### f01-04 Open the link in the email

- Boards: `f01-04-confirm-the-address` (desktop, phone)
- Same screen, other messages:
  - Confirming (after the button): 'Confirming your email address...' in the card while the call runs

#### f01-04a The link did not work (signed in) (failure)

- Boards: `f01-04a-link-did-not-work` (desktop, phone)
- Same screen, other messages:
  - F9: used, expired, replaced, another address or a taken address on a change: all the same answer, the text drawn here (the server cannot tell them apart, on purpose)
  - F10: rate limit on confirm (20 per 15 minutes): the server's text in the same place
  - F11: The request could not be sent: check your connection and try again.

#### f01-04b The link did not work (signed out) (failure)

- Boards: `f01-04b-link-did-not-work-signed-out` (desktop, phone)

### f01-05 Address confirmed

- Boards: `f01-05-address-confirmed` (desktop, phone)
- Same screen, other messages:
  - S4: after a change of address the heading reads 'Your new email address is confirmed' and the text 'From now on, sign in with your new address.' (drawn in f05-03)

#### f01-05a Confirmed, opened while signed out (other ending)

- Boards: `f01-05a-address-confirmed-signed-out` (desktop, phone)

## f02 Sign in, forgot and reset password

A signed-out visitor signs in, or asks for a reset link, opens it from the email and chooses a new password.

### f02-01 Sign in

- Boards: `f02-01-sign-in` (desktop, phone)
- Proposal: The line under the page title says who the page is for. Today a patient reads "Sign in to access your clinic dashboard". Code: new strings on the two pages. The third sign-in tip points to the Forgot link, because the app has no support address to contact. Code: change one string in LoginForm.
- Same screen, other messages:
  - Submitting: the button reads 'Signing in...' (Button, busy), the card stays in place
  - A signed-in visitor never sees this page: the app sends them to the page they came from (next) or the landing page

#### f02-01a Mistakes in the form (failure)

- Boards: `f02-01a-form-mistakes` (desktop, phone)
- Proposal: Sign-in and sign-up errors show inside the form, in plain words, with the field marked, instead of a 2-second toast with the server's raw text. Code: show the result of the mutation in the form's error slot (LoginForm's root.submit exists and never fires today) and map the answers to these sentences.
- Same screen, other messages:
  - F1: Email address is required / Email address is too long

#### f02-01b Wrong email address or password (failure)

- Boards: `f02-01b-wrong-details` (desktop, phone)
- Proposal: Sign-in and sign-up errors show inside the form, in plain words, with the field marked, instead of a 2-second toast with the server's raw text. Code: show the result of the mutation in the form's error slot (LoginForm's root.submit exists and never fires today) and map the answers to these sentences.
- Same screen, other messages:
  - F2 (today): toast 'Invalid email or password'. Drawn: 'The email address or password is not correct.' above the fields, both fields marked, same sentence for an unknown email address and a wrong password
  - F3: Too many attempts. Try again in N minutes. (5 per email and 30 per address in 15 minutes). Drawn in the same line: 'Too many sign-in attempts. Try again in N minutes.', fields not marked
  - F4: Unprocessable Entity with 'path: msg' lines. Drawn: 'Check the email address and the password, then try again.'
  - F5: Signing in is not possible right now. Please try again in a moment. (kept: already plain)
  - F6: Request body must be JSON / Email and password are required / A username is required / Request refused: cross-site request check failed. Drawn: 'Signing in did not work. Please try again.'
  - F7 (generic): Something went wrong / Signing in did not work. Drawn: 'Signing in did not work. Please try again.'
  - A session that ended in the middle of use sends the visitor here with no message (UNSURE 17 of the flow map); not drawn

### f02-02 Forgot your password

- Boards: `f02-02-forgot-password` (desktop, phone)
- Same screen, other messages:
  - Sending: the button reads 'Sending...'

#### f02-02a Address not valid (failure)

- Boards: `f02-02a-address-not-valid` (desktop, phone)
- Same screen, other messages:
  - F1 at the route (empty address): 422 'Invalid email', shown as 'Enter a valid email address'

#### f02-02b Too many requests (failure)

- Boards: `f02-02b-too-many-requests` (desktop, phone)
- Same screen, other messages:
  - F3: any other failure, in the same Notice: The service could not be reached. Please try again. (502)
  - F9: Invalid password / Unprocessable Entity (non-string body at the route) are not reachable from the form

### f02-03 Check your inbox

- Boards: `f02-03-check-your-inbox` (desktop, phone)
- Sends: `password-reset`
- Same screen, other messages:
  - The same text for an unknown address: the server does not reveal whether an account uses it

### f02-04 Choose a new password

- Boards: `f02-04-new-password` (desktop, phone)
- Same screen, other messages:
  - Saving: the button reads 'Saving...'
  - F8 (client): the repeat field says 'Passwords do not match'; the new password has the same rules as sign-up

#### f02-04a Password refused (failure)

- Boards: `f02-04a-password-refused` (desktop, phone)
- Same screen, other messages:
  - F5: the server's text for the password (for example 'Password must be at least 8 characters long') or its message in the Notice; the link's token is kept so the visitor retypes
  - F6: Too many attempts from your network for now. Please try again in N minutes. (or 'later') in the same Notice
  - F9: The service could not be reached. Please try again. in the same Notice

#### f02-04b The link did not work (failure)

- Boards: `f02-04b-link-did-not-work` (desktop, phone)
- Same screen, other messages:
  - F4: used, expired (30 minutes) or issued for another address: all the same text

#### f02-04c Opened without the link (state)

- Boards: `f02-04c-opened-without-link` (desktop, phone)

### f02-05 Password changed

- Boards: `f02-05-password-changed` (desktop, phone)
- Sends: `password-changed`
- Same screen, other messages:
  - password-changed is sent only when the address is confirmed

## f03 Book an appointment

Nadia Ferchichi, signed out, searches for a dentist in Tunis, opens Dr. Amira Ben Salah's page, picks "Check-up and cleaning", then the day Thu 17 Dec 2026 and its 09:00, signs in on the way, confirms with a note and is booked; every failure of the search, the dentist's page, the free times and the confirm page sits under its step.

### f03-01 Find a dentist

- Boards: `f03-01-find-a-dentist` (desktop, phone)

#### f03-01a No dentist matches the search (state)

- Boards: `f03-01a-no-results` (desktop, phone)
- Same screen, other messages:
  - Flow 3 F5: "No dentist is listed yet. Please come back later." (no filter: same card, no button)
  - Flow 3 F6: "This page is past the last result." with the link "Go to the first page" (same card, that link in place of "Show all dentists")

#### f03-01b The doctor search is not available (failure)

- Boards: `f03-01b-search-unavailable` (desktop, phone)

### f03-02 Results for Tunis

- Boards: `f03-02-results-in-tunis` (desktop, phone)

### f03-03.1 The dentist's page: the days with a free time (signed out)

- Boards: `f03-03h-days-with-a-free-time` (desktop, phone)
- Same screen, other messages:
  - Days first is the owner's change of 2026-12-13: the week shows only its days with a free time, one button each; a day's times show once the day is picked. Today the app lists every day that has a free time, each with all its times open. Code: BookingSection keeps the picked day in state (set from ?at= when the page is reopened with a time); same free-times answer, no new data
  - The last bookable week: "Next week" disabled (the first week, drawn here, has "Previous week" disabled)

#### f03-03b Loading the free times (state)

- Boards: `f03-03b-loading-free-times` (desktop, phone)

#### f03-03c No free time this week (state)

- Boards: `f03-03c-no-free-time` (desktop, phone)

#### f03-03d The free times could not be loaded (failure)

- Boards: `f03-03d-free-times-failed` (desktop, phone)
- Same screen, other messages:
  - Flow 3 F9 (429): "Too many requests. Wait a moment and try again."

#### f03-03e The dentist takes no online booking (state)

- Boards: `f03-03e-no-online-booking` (desktop, phone)

#### f03-03f Doctor not found (failure)

- Boards: `f03-03f-doctor-not-found` (desktop, phone)

#### f03-03g The dentist's page could not be loaded (failure)

- Boards: `f03-03g-page-could-not-load` (desktop, phone)
- Proposal: A Dentini page when a dentist's page cannot be loaded (the service is down), with "Back to the doctor search" and "Try again". Today Next's default error page shows, with no way back (dead end 4). Code: add an error.tsx for doctors/[slug] (or one for the whole client). New wording.

### f03-03.2 A day picked: its free times

- Boards: `f03-03i-day-picked` (desktop, phone)
- Same screen, other messages:
  - Picking another day swaps the times; a time picked before is dropped
  - Flow 3 step 5: reopened from "Choose another time" with ?act=&at=, the day of that time is open; a time that is no longer free is dropped from the choice, so the page looks like this board ("Pick a time to continue.", "Continue to book" disabled)

### f03-03.3 A time picked (signed out)

- Boards: `f03-03-dentist-page` (desktop, phone, desktop dark, phone dark)

#### f03-03a Already signed in: Continue to book (state)

- Boards: `f03-03a-signed-in-time-picked` (desktop, phone)

### f03-04 Sign in on the way

- Boards: `f03-04-sign-in-to-book` (desktop, phone)
- Proposal: The sign-in page says why the visitor is there when they come from a booking (next=/book...): "Sign in to book this time" with the product's own sentence "You come back to this choice afterwards." Today the page shows nothing about the booking. Code: the login page checks that next starts with /book and shows the Notice; no new data.
- Same screen, other messages:
  - Flow 3 step 4: "Create an account" leads to part b's sign-up (f01-01-sign-up) with the same ?next=; after the account is confirmed the visitor comes back to the confirm page
  - Flow 3 F20 and Flow 4 F8: a session lost on /book or /appointments sends the visitor to this sign-in page with ?next= (drawn once here)
  - Sign-in failures (wrong details, too many attempts) belong to flow f02 (part b)

### f03-05 Confirm the booking

- Boards: `f03-05-confirm-booking` (desktop, phone)

#### f03-05a Checking your profile (state)

- Boards: `f03-05a-checking-profile` (desktop, phone)

#### f03-05b Profile incomplete: fill in the details, then back to the booking (state)

- Boards: `f03-05b-complete-profile` (desktop, phone)
- Same screen, other messages:
  - Flow 3 F15: the server answers 409 PROFILE_INCOMPLETE on "Confirm booking": the same redirect to this page

#### f03-05c Email address not confirmed (failure)

- Boards: `f03-05c-email-not-confirmed` (desktop, phone)

#### f03-05d The time was just taken (failure)

- Boards: `f03-05d-time-just-taken` (desktop, phone)
- Same screen, other messages:
  - Flow 3 F16, no other time: "This time is no longer available" followed by "No other free time that day." in place of the chips

#### f03-05e Limit of 5 upcoming bookings (failure)

- Boards: `f03-05e-booking-limit` (desktop, phone)
- Proposal: The message about the 5 upcoming bookings gets a "My appointments" button, since it asks the patient to cancel one there (dead end 6). Code: add the link to the conflict block of BookingConfirmation.tsx when the 409 is the upcoming-bookings limit. Also: the raw "Booking not available" (404, dead end 7) is shown in the same place in plain words: "Online booking is not available for this dentist right now. Please call the practice." Code: map that 404 message in BookingConfirmation.tsx.
- Same screen, other messages:
  - Flow 3 F18: "You have already made 10 online bookings in the last 24 hours. Please try again later, or call the practice."
  - Flow 3 F19: "Booking not available" (raw today; proposed: "Online booking is not available for this dentist right now. Please call the practice.")
  - Flow 3 F20: "Choose a reason and a time first"
  - Flow 3 F21: "The service could not be reached. Please try again." and any other API message, verbatim

#### f03-05f The booking link is not valid (failure)

- Boards: `f03-05f-link-not-valid` (desktop, phone)
- Same screen, other messages:
  - Flow 3 F11: "This dentist is not available for online booking any more." with "Find a dentist"
  - Flow 3 F12: "This booking is not available any more. Pick a reason and a time again, or call the practice." with "Back to the dentist's page"
  - Flow 3 F13: the profile could not be fetched: today the message alone in an alert line; drawn here it would be this card with "Try again"

### f03-06 Booked

- Boards: `f03-06-booked` (desktop, phone)
- Sends: `booking-confirmed`, `booking-received`

## f04 My appointments

Nadia Ferchichi opens My appointments, sees her booking of Thu 17 Dec 2026 at 09:00 under Upcoming and her past visits, cancels it before Wed 16 Dec 2026, 09:00; another path removes her connection to the practice's record.

### f04-01 My appointments: upcoming and past

- Boards: `f04-01-my-appointments` (desktop, phone, desktop dark, phone dark)
- Proposal: Each card that can still be cancelled says until when ("You can cancel it online until Wed 16 Dec 2026, 09:00."), as the AppointmentCard component does. Today the list shows the deadline only once it has passed. Code: show appointment.cancelUntil when canCancel is true.
- Same screen, other messages:
  - Flow 4 F9: a booking cancelled by the practice shows "Cancelled" with "by the practice" (drawn in Past)

#### f04-01a Loading your appointments (state)

- Boards: `f04-01a-loading` (desktop, phone)

#### f04-01b No appointments yet (state)

- Boards: `f04-01b-no-appointments` (desktop, phone)

#### f04-01c The list could not be loaded (failure)

- Boards: `f04-01c-could-not-load` (desktop, phone)
- Proposal: The load error says what happened in plain words and offers "Try again" (reloads the list). Today it is one line, "Your appointments could not be loaded: {message}", with no way on. Code: a Notice with a retry button in MyAppointments.

### f04-02 Cancel this appointment? (Thu 17 Dec, 09:00)

- Boards: `f04-02-cancel-dialog` (desktop, phone)

#### f04-02a Too late to cancel online (Wed 16 Dec, 10:00, pressed at 10:01) (failure)

- Boards: `f04-02a-too-late` (desktop, phone)
- Proposal: After "It is too late to cancel online" the card refreshes: the Cancel button goes and the card says until when cancelling was possible and the practice's phone number. Today the button stays and the same error returns on a second try (dead end 5). Code: on that 409, reload the appointment (or set canCancel false) and keep the Notice.
- Same screen, other messages:
  - Flow 4 F4: "This appointment cannot be cancelled online. Please call the practice."
  - Flow 4 F5: "Appointment not found"
  - Flow 4 F7: removing the connection fails: the API message in the same error Notice under the record card
  - Flow 4 F6: a booked card past its deadline when the page opens: the same foot line without a Notice

### f04-03 Cancelled

- Boards: `f04-03-cancelled` (desktop, phone)
- Sends: `booking-cancelled`, `booking-cancelled-by-patient`
- Proposal: After a cancellation a success toast says it worked ("Appointment cancelled"); today the card changes in place without a word (dead end 5). Code: a toast in onCancelled. New wording.

### f04-04 Remove the connection to the practice? (other path from step 01)

- Boards: `f04-04-remove-connection` (desktop, phone)

### f04-05 Connection removed: the list without the practice's record

- Boards: `f04-05-connection-removed` (desktop, phone)
- Proposal: After the connection is removed a toast says so; today the list reloads on page 1 without a word. Code: a toast in onConnectionRemoved. New wording.

## f05 Profile

A signed-in patient keeps her details, changes her email address (confirmed by a link sent to the new one) and signs out everywhere.

### f05-01 Your profile

- Boards: `f05-01-profile` (desktop, phone)
- Proposal: A way to start a dentist application from the profile: the Account card offers "Apply as a dentist" to a signed-in patient, who today finds no link except the new footer. Code: one link in Profile/index.tsx, shown while the account has no application and no dashboard access.
- Same screen, other messages:
  - Saving: the button reads 'Saving...'
  - Loading: 'Loading your profile...' before the page

#### f05-01a Profile saved (state)

- Boards: `f05-01a-profile-saved` (desktop, phone)
- Proposal: A way to start a dentist application from the profile: the Account card offers "Apply as a dentist" to a signed-in patient, who today finds no link except the new footer. Code: one link in Profile/index.tsx, shown while the account has no application and no dashboard access.
- Same screen, other messages:
  - With next and a complete profile, the app goes straight back to the booking instead of showing this

#### f05-01b Mistakes in the details (arrived from a booking) (failure)

- Boards: `f05-01b-details-mistakes` (desktop, phone)
- Proposal: A way to start a dentist application from the profile: the Account card offers "Apply as a dentist" to a signed-in patient, who today finds no link except the new footer. Code: one link in Profile/index.tsx, shown while the account has no application and no dashboard access.
- Same screen, other messages:
  - F2: Full name must be 2 to 100 characters / Full name can only contain letters, spaces, hyphens, apostrophes and dots
  - F2: Birth date must be in 1900 or later / Birth date must be in the past / Birth date is required
  - F2: Phone number is required
  - F3: the server's field messages (Full name must be 2 to 100 letters, spaces, hyphens, apostrophes or dots / Birth date must be a real date (YYYY-MM-DD) ... / Invalid Phone Number: digits, spaces and + ( ) - . (3 to 30 characters)) under the same fields, and a form Notice with the API message above the button

#### f05-01c Address not confirmed yet (state)

- Boards: `f05-01c-address-not-confirmed` (desktop, phone)
- Proposal: A way to start a dentist application from the profile: the Account card offers "Apply as a dentist" to a signed-in patient, who today finds no link except the new footer. Code: one link in Profile/index.tsx, shown while the account has no application and no dashboard access.
- Same screen, other messages:
  - The bar's button 'Send the link again' reads 'Sending...' while it runs; the answer texts are those of f01-03

#### f05-01d The profile could not be loaded (failure)

- Boards: `f05-01d-profile-not-loaded` (desktop, phone)
- Same screen, other messages:
  - F1: 401 'Sign in to see your profile': the visitor is sent to sign in and returns here (the session lost case, drawn once in f02)

### f05-02 Change your email address

- Boards: `f05-02-email-change-sent` (desktop, phone)
- Sends: `email-change-confirmation`, `email-change-requested`
- Proposal: A way to start a dentist application from the profile: the Account card offers "Apply as a dentist" to a signed-in patient, who today finds no link except the new footer. Code: one link in Profile/index.tsx, shown while the account has no application and no dashboard access.
- Same screen, other messages:
  - Cancel the change: the Notice goes and the status reads 'The change of address was cancelled.' (the page of f05-01)
  - F9: cancel fails: a Notice with the server's message above the form
  - F8: Enter the new address and your current password (route, not reachable from the form)
  - F4 (client, under the fields): Enter a valid email address / This is already your email address / Enter your current password

#### f05-02a Address already in use (failure)

- Boards: `f05-02a-email-in-use` (desktop, phone)
- Proposal: An address already in use says "This email address already has an account. Use another address." under the field instead of the technical "Duplicate keys". Code: EmailSettings shows its own sentence for a 400 on the email field. A way to start a dentist application from the profile: the Account card offers "Apply as a dentist" to a signed-in patient, who today finds no link except the new footer. Code: one link in Profile/index.tsx, shown while the account has no application and no dashboard access.
- Same screen, other messages:
  - F6 (today): 'Duplicate keys' under the email field
  - F5: 'The current password is not correct' under Current password (403); a wrong password counts as a failed sign-in
  - F7: a form Notice 'Too many attempts. Try again in N minutes.'

### f05-03 New address confirmed

- Boards: `f05-03-new-address-confirmed` (desktop, phone)
- Same screen, other messages:
  - F12: the link opened by another account or signed out: the same page or the invalid-link text of f01-04a (UNSURE in the flow map)

### f05-04 Sign out everywhere

- Boards: `f05-04-sign-out-everywhere` (desktop, phone)
- Proposal: "Sign out everywhere" asks first, because it ends this device's session too. Code: a confirm dialog before the call (the dashboard already has the confirm component). Also: plain "Sign out" in the account menu always leads to the landing page, on public pages too (today it stays on the page there).
- Same screen, other messages:
  - Today: no dialog; the button reads 'Signing out...' and the page loads the landing page, signed out
  - F10: Signing out everywhere did not work. Please try again. in an error Notice in the Sessions card, the button back to 'Sign out everywhere'

## f06 Apply as a dentist

A signed-in account sends the practice's details, waits for the administrator, and then opens the dashboard (approved) or corrects the details and applies again (rejected).

### f06-01 Apply as a dentist

- Boards: `f06-01-application` (desktop, phone)
- Same screen, other messages:
  - No application, no draft (a patient who comes from the footer or the profile): the same page with empty fields and no line above them
  - Sending: the button reads 'Sending...'
  - F10: Sign in to see or send your application (401): the visitor is sent to sign in
  - F11: after 'Open the dashboard', a toast 'Your session has ended: sign in again' (then sign in) or 'Something went wrong. Please try again.'

#### f06-01a Draft kept, address not confirmed (state)

- Boards: `f06-01a-draft-email-not-confirmed` (desktop, phone)
- Proposal: The unconfirmed-address prompt of the application page is a warning Notice with the same wording as today; the page also shows the shell's warning bar, as the app does.
- Same screen, other messages:
  - F3: the same prompt appears as the answer to a refused 'Send application' (403, address not confirmed), with an alert role

#### f06-01b Mistakes in the form (failure)

- Boards: `f06-01b-form-mistakes` (desktop, phone)
- Same screen, other messages:
  - F2: {label} must not exceed N characters (practice name, licence number and the address parts)
  - F8: 422 from the server, 'Invalid Practice Name: 1 to N characters', 'Invalid city: ...', 'Invalid Phone Number', 'Invalid Licence Number: 1 to 100 characters': shown as the sentences above, under the field

#### f06-01c The server refused the application (failure)

- Boards: `f06-01c-application-refused` (desktop, phone)
- Same screen, other messages:
  - F5: Your account already belongs to a practice
  - F6: Your application has already been approved
  - F7: Only an account can apply
  - F9: The application could not be sent: check your connection.
  - F8 of flow 1 (a dentist who signs up with an address already confirmed): 'Your account was created, but your application could not be sent: {message} Check the details and send it again.' in the same Notice, the button reads 'Send again'

#### f06-01d The application could not be loaded (failure)

- Boards: `f06-01d-application-not-loaded` (desktop, phone)
- Same screen, other messages:
  - F1: the server's message in place of the sentence

### f06-02 Under review

- Boards: `f06-02-under-review` (desktop, phone)
- Same screen, other messages:
  - F4 (pending, a second send): the page shows only this state, no form (F13)

### f06-03 Approved

- Boards: `f06-03-approved` (desktop, phone)
- Same screen, other messages:
  - Opening: the button reads 'Opening...' while the session is renewed
  - F11: toast 'Your session has ended: sign in again' or 'Something went wrong. Please try again.'
  - The email doctor-application-approved is sent by the administrator's approval (flow f14); it says 'sign out and sign in again' if the button does not open yet

#### f06-03a Approved, access not ready (Check again) (state)

- Boards: `f06-03a-access-not-ready` (desktop, phone)
- Proposal: "Check again" answers: while it asks, the button is busy; when the access is still not there, a line under it says so and what to do. Today nothing visible happens. Code: set a status string after the refetch in Application/index.tsx.
- Same screen, other messages:
  - F12 (today): nothing visible happens when the role is still missing

### f06-04 Rejected, apply again

- Boards: `f06-04-rejected` (desktop, phone)
- Same screen, other messages:
  - The email doctor-application-refused ('My application' button) is sent when the administrator rejects (flow f14); it does not carry the reason

## f07 Dashboard: getting in

A dentist opens the dashboard signed out, signs in with the dashboard's own form and lands on Home; the branches show a wrong password, the unconfirmed-address bar, an account in no practice, and an account still waiting for access, whose "Sign out" leads back to the signed-out Home.

### f07-01 Dashboard, signed out

- Boards: `f07-01-dashboard-signed-out` (desktop, phone)
- Proposal: Dead end 18 and 19: the signed-out Home no longer raises the warning toast "Please sign in to continue" (the page says it), its card gets a "Sign in to continue" button and a way back to the patient site, and the top bar's "Sign in" opens the dashboard's own sign-in. Code: drop the toast in AuthContext for the Home route; two links in pages/Home.

### f07-02 Sign in

- Boards: `f07-02-sign-in` (desktop, phone)
- Proposal: Dead end 19: the dashboard sign-in gets the shared form's footer "Don't have an account? Sign up here" (to the patient site's sign-up) and a line back to the patient site, and after signing in it returns to the page in ?next= instead of always Home. Code: pass the footer to LoginForm, add the link, read next as the patient site does.
- Same screen, other messages:
  - 7.2 F3 (422 and duplicate shapes): as the patient site's sign-in (flow f02), in the same message line.

#### f07-02a Wrong email or password (failure)

- Boards: `f07-02a-wrong-details` (desktop, phone)
- Proposal: A wrong email or password shows in the form's own message line above the fields (AuthForm error state), not in a 2-second toast. The same line carries the rate limit, "The session could not be started" and "Your session has ended" messages. Code: show the error from AuthContext in LoginForm's root error.
- Same screen, other messages:
  - 7.2 F2: Too many attempts. Try again in 15 minutes.
  - 7.2 F4: The session could not be started. Please try again.
  - 7.2 F4 (fallback): The login did not work
  - 7.2 F5 (session ended mid-use, the visitor lands here): Your session has ended. Please sign in again.
  - 2.2 F1 (shared form, under the fields, not in the line): Email address is required / Please enter a valid email address / Email address is too long / Password is required

### f07-03 Home

- Boards: `f07-03-home` (desktop, phone)
- Proposal: New: the sidebar shows a number next to Online bookings, the online bookings not yet linked to a patient record (4 here: two of Nadia Ferchichi, one of Omar Zouari, one of Salma Dridi). Today's app shows no number. Code: count the bookings without a patient record in the list the Online bookings page already loads; no new server feature.

#### f07-03a Email address not confirmed (state)

- Boards: `f07-03a-email-not-confirmed` (desktop, phone)
- Same screen, other messages:
  - 7.2 F9 (resend busy): both buttons are disabled and the first reads "Please wait..."
  - 7.2 F9 ("I have confirmed it"): renews the session; the bar leaves once the address is confirmed
  - 7.2 F9 (resend refused): Too many requests for now. Please try again in 10 minutes. / Your session has ended. Please sign in again. / The link could not be sent right now. Please try again in a moment.

#### f07-03b No practice (state)

- Boards: `f07-03b-no-practice` (desktop, phone)
- Same screen, other messages:
  - 7.2 F7 (no right for a page): title "No access", text "Your account does not have access to this page."

#### f07-03c Menu open (phone) (state)

- Boards: `f07-03c-menu-open` (phone)
- Same screen, other messages:
  - On a phone the dashboard menu is a drawer over the page; every phone board's menu button opens this board, and its rows lead to each section's first page.

#### f07-03d Home with today's work (proposal) (state)

- Boards: `f07-03d-home-proposal` (desktop, phone)
- Proposal: New idea, not in the app: Home shows the dentist's day instead of a placeholder. A greeting with the date; "Next appointment" large, with the one in progress under it; "Today", the day's appointments in time order as the calendar's day list draws them (time, patient, act, status, the calendar's mark for a booking made online), each a link to where the dashboard already opens it (the patient's appointments, or Online bookings for an online booking); "Online bookings waiting to be linked" with a way to Online bookings; and three quick actions (Add patient, Calendar, Acts). Why: a dentist who signs in wants to see her day and what needs her, not a description of the app. Code: no new endpoint; Home reuses the Calendar page's appointments query for one day (today, in the practice's time zone) and the Online bookings list query, keeping the bookings that are Booked and in no patient record (the sidebar pill already counts them); next, now, the greeting and "starts in" are worked out in the browser from the current time. Patient and act counts are left out.

#### f07-03e Home with today's work, nothing today (proposal) (state)

- Boards: `f07-03e-home-proposal-empty` (desktop, phone)
- Proposal: Proposal (Home with today's work), on a day with nothing: no next appointment card, "Today" says "No appointments today." with a way to the calendar, and the bookings card says none is waiting. Code: the same two queries as the full Home, empty answers; no new endpoint.

### f07-04 Waiting for access

- Boards: `f07-04-waiting-for-access` (desktop, phone)

#### f07-04a Check again: still no access (state)

- Boards: `f07-04a-still-waiting` (desktop, phone)
- Proposal: Dead end 17: "Check again" answers. When access is still missing, a status line under the buttons says so; today nothing changes and nothing is said. Code: after refreshSession, set a status text when hasClinicAccess is still false.

## f08 Patients

The dentist finds patients (search, sort, pages), adds Salma Dridi, edits Leila Trabelsi, archives Karim Mansour and restores Hatem Cherif from the archived view; each failure sits under its step and every form has a way back.

### f08-01 Patients list

- Boards: `f08-01-patients` (desktop, phone, desktop dark, phone dark)
- Same screen, other messages:
  - 8.2 F11 (no right to write): Add patient, Edit, Archive and Restore are not shown.

#### f08-01a Loading (state)

- Boards: `f08-01a-loading` (desktop, phone)

#### f08-01b The list could not be loaded (failure)

- Boards: `f08-01b-could-not-load` (desktop, phone)
- Proposal: Dead end 15 and 16: a list or record that fails to load shows this message with "Try again" in place of the content, never the empty state ("No patients yet.") or the bare "Failed to load data" or the router's default error screen. Code: read isError of the queries and add an errorElement to the patient and appointment routes, rendering PageMessage.
- Same screen, other messages:
  - 8.2 F3 / dead end 15 (list): this board.
  - 8.2 F9 / dead end 16 (edit patient could not load): the same message on the Edit patient page, title "The patient could not be loaded", "Try again".
  - 9.2 F6 (the appointments page, new or edit appointment could not load): the same message, title "The appointments could not be loaded" or "The appointment could not be loaded", "Try again".
  - 8.2 F8 (Patient not found): title "This patient was not found", text "It may have been removed. Go back to the patient list.", action "Back to patients".

### f08-02 Search

- Boards: `f08-02-search` (desktop, phone)

#### f08-02a Nothing matches (state)

- Boards: `f08-02a-no-match` (desktop, phone)
- Same screen, other messages:
  - 8.2 F2 (no patient at all): No patients yet. (with the "Add patient" button in the empty state)
  - 8.2 F2 (archived view empty): No archived patients.

### f08-03 Sort and pages: page 2

- Boards: `f08-03-page-2` (desktop, phone)

### f08-04 Add patient

- Boards: `f08-04-add-patient` (desktop, phone)
- Proposal: Dead end 20: the form has a way back. "Cancel" (where "Reset form" is today) returns to the list without saving, and the breadcrumb (desktop) or the back link (phone) leads to the list too. Code: replace the Reset button with a link to the list.
- Same screen, other messages:
  - Saving: the button reads "Saving..." with its spinner (Button loading state).

#### f08-04a Field errors (failure)

- Boards: `f08-04a-field-errors` (desktop, phone)
- Proposal: Dead end 20: the form has a way back. "Cancel" (where "Reset form" is today) returns to the list without saving, and the breadcrumb (desktop) or the back link (phone) leads to the list too. Code: replace the Reset button with a link to the list.
- Same screen, other messages:
  - 8.2 F4: Full name is required / Birth date is required / Birth date cannot be in the future / Phone number is required

#### f08-04b Duplicate patient (failure)

- Boards: `f08-04b-duplicate` (desktop, phone)
- Proposal: Dead end 23: a duplicate patient is explained in plain words in the form, where the user is looking, instead of the toast "Duplicate keys" with "Please provide another value for ...". Code: map the 400 duplicate answer of the patients API to this notice in the form; no server change. Dead end 20: the form has a way back. "Cancel" (where "Reset form" is today) returns to the list without saving, and the breadcrumb (desktop) or the back link (phone) leads to the list too. Code: replace the Reset button with a link to the list.
- Same screen, other messages:
  - 8.2 F6 (server checks, same notice place): Invalid Full Name / Invalid Phone Number / Invalid Birth Date / Invalid Email

### f08-05 Patient added

- Boards: `f08-05-patient-added` (desktop, phone)
- Same screen, other messages:
  - 8.1 step 3 (after Edit): Successfully updated the patient

### f08-06 Edit patient

- Boards: `f08-06-edit-patient` (desktop, phone)
- Proposal: Dead end 20: the form has a way back. "Cancel" (where "Reset form" is today) returns to the list without saving, and the breadcrumb (desktop) or the back link (phone) leads to the list too. Code: replace the Reset button with a link to the list.
- Same screen, other messages:
  - Same field errors and duplicate notice as Add patient (04a, 04b).

### f08-07 Archive: confirm

- Boards: `f08-07-archive-confirm` (desktop, phone)

### f08-08 Patient archived

- Boards: `f08-08-patient-archived` (desktop, phone)
- Same screen, other messages:
  - 8.2 F10 (archive failed): an error toast with the server's text, the row stays.

### f08-09 Archived patients

- Boards: `f08-09-archived-patients` (desktop, phone)

### f08-10 Patient restored

- Boards: `f08-10-patient-restored` (desktop, phone)
- Proposal: Dead end 28 (restore without a confirm): kept as one click on purpose. Restoring loses nothing and archiving again undoes it; the toast says what happened and the row leaves the archived list. No code change.
- Same screen, other messages:
  - 8.2 F7 (restore clash, error toast, the row stays): An active patient with the same name, birth date and phone number already exists. Change one of the two records, then restore this patient.
  - 8.2 F10 (restore failed): an error toast with the server's text.

## f09 One patient's appointments

From Leila Trabelsi's row the dentist opens her appointments, adds a root canal treatment, marks this morning's filling Completed and Paid in the edit form, and deletes a cancelled appointment; deleting her live online booking is refused with a way to Online bookings.

### f09-01 Appointments of one patient

- Boards: `f09-01-appointments` (desktop, phone)
- Same screen, other messages:
  - 9.1 step 2 (archived patient): a warning Notice "Archived patient" with "This patient is archived: hidden from the patient list and from matching suggestions. The medical history, the appointments and any link to an online account are kept, and you can still manage them here." and a "Restore" button, in the place of the linked notice.

#### f09-01a No appointments yet (state)

- Boards: `f09-01a-no-appointments` (desktop, phone)

### f09-02 New appointment

- Boards: `f09-02-new-appointment` (desktop, phone)
- Proposal: Dead end 20: "Cancel" leads back to the patient's appointments; "Reset form" is gone. Dead end 21 (no clash or working-hours check) and 22 (no shortcuts for completed and no-show) are not changed here: the status is still set in this form. Code: replace the Reset button with a link.
- Same screen, other messages:
  - Saving: the button reads "Scheduling..." (new) or "Updating..." (edit).

#### f09-02a Field errors (failure)

- Boards: `f09-02a-field-errors` (desktop, phone)
- Proposal: Dead end 20: "Cancel" leads back to the patient's appointments; "Reset form" is gone. Dead end 21 (no clash or working-hours check) and 22 (no shortcuts for completed and no-show) are not changed here: the status is still set in this form. Code: replace the Reset button with a link.
- Same screen, other messages:
  - 9.2 F2: Appointment start is required / Total cost is required / Cost is too high / Appointment notes are required / Notes must not exceed 1000 characters / Teeth notation too long / Add at least one medical procedure (under the procedures)
  - 9.2 F5 (server, error toast today): Appointment not found / MedicalHistory not found / an act archived or not found / the end must be after the start

### f09-03 Appointment added

- Boards: `f09-03-appointment-added` (desktop, phone)

### f09-04 Edit: status and payment

- Boards: `f09-04-edit-appointment` (desktop, phone)
- Sends: `booking-moved (only if the start changes and the record is linked; not for a start in the past)`
- Proposal: Dead end 20: "Cancel" leads back to the patient's appointments; "Reset form" is gone. Dead end 21 (no clash or working-hours check) and 22 (no shortcuts for completed and no-show) are not changed here: the status is still set in this form. Code: replace the Reset button with a link.
- Same screen, other messages:
  - 9.2 F7 (status set to Cancelled on an online booking): the same form; whether the booking-cancelled email is sent is unsure in the flow map.

### f09-05 Appointment updated

- Boards: `f09-05-appointment-updated` (desktop, phone)

### f09-06 Delete: confirm

- Boards: `f09-06-delete-confirm` (desktop, phone)
- Same screen, other messages:
  - 9.1 step 3 (Unlink, from the linked notice): the same dialog, title "Unlink the online account?", message "Unlink this patient record from the online account? The account will no longer see the appointments the practice entered in this record. Its online bookings stay in the record.", buttons "Cancel" and "Unlink". Result toast: "The online account is no longer linked"; if linked again meanwhile, toast "This record was linked to an online account again meanwhile. Check it before unlinking again."

#### f09-06a A live online booking cannot be deleted (failure)

- Boards: `f09-06a-delete-refused` (desktop, phone)
- Proposal: The refusal to delete a live online booking shows as a notice above the list with a link to Online bookings, where it can be cancelled, instead of a 6-second toast. Same words as today. Code: render the 409 answer in a Notice with a link.

### f09-07 Appointment deleted

- Boards: `f09-07-appointment-deleted` (desktop, phone)

## f10 Acts

The dentist keeps the catalogue of acts: opens the list, adds and edits an act, archives one and restores it. Failures and every state of the list are drawn.

### f10-01 Acts list

- Boards: `f10-01-acts` (desktop, phone)

#### f10-01a Loading the acts (state)

- Boards: `f10-01a-loading-acts` (desktop, phone)

#### f10-01b No acts yet (state)

- Boards: `f10-01b-no-acts-yet` (desktop, phone)
- Same screen, other messages:
  - F1: "No archived acts." (Show archived on, none archived)
  - F1: Nothing matches "{keyword}". (search without a result)

#### f10-01c The acts could not be loaded (failure)

- Boards: `f10-01c-acts-could-not-load` (desktop, phone)
- Proposal: Acts list: a failed load shows "The acts could not be loaded." with Try again. Today the query has no error handling, so a failed load shows the empty state "No acts yet.", which is wrong. Code: use the query's error flag and show a Notice with a refetch button (the same for Patients, All practices and Applications).
- Same screen, other messages:
  - Dead end 15: today the failed load shows "No acts yet."; this board replaces it

#### f10-01d Archived acts (state)

- Boards: `f10-01d-archived-acts` (desktop, phone)

### f10-02 Add an act

- Boards: `f10-02-add-act` (desktop, phone)
- Proposal: A Cancel button on the form that returns to the acts list (the breadcrumb leads back too), in place of "Reset". Today no add or edit form has a way back except the browser's back button, and "Reset" sits next to a form that goes back by itself. Code: a secondary link to /acts next to Save; drop Reset.

#### f10-02a Fields to fix (failure)

- Boards: `f10-02a-add-act-checks` (desktop, phone)
- Proposal: A Cancel button on the form that returns to the acts list (the breadcrumb leads back too), in place of "Reset". Today no add or edit form has a way back except the browser's back button, and "Reset" sits next to a form that goes back by itself. Code: a secondary link to /acts next to Save; drop Reset.
- Same screen, other messages:
  - F2: "Name must be at least 3 characters"
  - F2: "Name must not exceed 100 characters"
  - F2: "Name can only contain letters, numbers, spaces, and basic punctuation"
  - F2: "Description must be at least 20 characters"
  - F2: "Description must not exceed 1000 characters"
  - F2: "Price cannot be negative"
  - F2: "Price is too high"
  - F2: "Duration must be a whole number of minutes from 5 to 480, in steps of 5"
  - Edit act shows the same field errors

#### f10-02b An act with this name exists (failure)

- Boards: `f10-02b-add-act-duplicate-name` (desktop, phone)
- Proposal: A duplicate act name is shown in plain words under the name field: "An act with this name already exists. Choose another name." Today the API's technical "Duplicate keys" is shown as a toast. Code: map the 400 "Duplicate keys" on the name field to this sentence (the same for the patients form).
- Same screen, other messages:
  - F4: 400 "Duplicate keys" on the name field and in a toast (shown here in plain words)
  - Edit act shows the same message when the new name is taken

#### f10-02c Act saved, back on the list (other ending)

- Boards: `f10-02c-act-saved` (desktop, phone)
- Same screen, other messages:
  - Edit act, after Save: toast "Successfully updated the act" and the list (the edit board's Save leads to the list)

### f10-03 Edit an act

- Boards: `f10-03-edit-act` (desktop, phone)
- Proposal: A Cancel button on the form that returns to the acts list (the breadcrumb leads back too), in place of "Reset". Today no add or edit form has a way back except the browser's back button, and "Reset" sits next to a form that goes back by itself. Code: a secondary link to /acts next to Save; drop Reset.

#### f10-03a The act could not be loaded (failure)

- Boards: `f10-03a-edit-act-could-not-load` (desktop, phone)
- Proposal: Edit act: a failed load shows a plain message with Try again and a way back to the acts. Today the route shows the bare text "Failed to load data" with no way out. Code: an error element on the edit routes that renders a page message with a retry and a link to /acts.
- Same screen, other messages:
  - F6: 404 "Act not found" (the act was removed meanwhile): same page, with the sentence "This act could not be found. It may have been removed."
  - F7: edit load failure "Failed to load data" (this board)

### f10-04 Archive an act

- Boards: `f10-04-archive-act-question` (desktop, phone)

### f10-05 Act archived

- Boards: `f10-05-act-archived` (desktop, phone)
- Same screen, other messages:
  - F8: archive failure: an error toast with the API's text (4000 ms), the list unchanged

### f10-06 Restore an archived act

- Boards: `f10-06-restore-act-question` (desktop, phone)
- Proposal: Restore asks first, like Archive: "Restore this act?" with the same two answers. Today Restore acts at once and Archive asks. Code: use the existing confirm dialog before restoreAct; no server change.

#### f10-06a The name is taken by an active act (failure)

- Boards: `f10-06a-restore-act-name-taken` (desktop, phone)
- Same screen, other messages:
  - F8: restore failure with another API text (toast, 4000 ms)
  - F6: 404 "Act not found"

### f10-07 Act restored

- Boards: `f10-07-act-restored` (desktop, phone)
- Same screen, other messages:
  - F1: when the last archived act is restored the list reads "No archived acts."

## f11 Online bookings

The dentist reads the online bookings, cancels one (the patient is emailed) and links a booking's account to a patient record (the account is emailed).

### f11-01 Online bookings list

- Boards: `f11-01-online-bookings` (desktop, phone)

#### f11-01a Loading the bookings (state)

- Boards: `f11-01a-loading-bookings` (desktop, phone)

#### f11-01b The online bookings could not be loaded (failure)

- Boards: `f11-01b-bookings-could-not-load` (desktop, phone)
- Proposal: Try again on the load error: the notice "The online bookings could not be loaded." gets a retry button. Today the notice has no action. Code: refetch from the notice.

#### f11-01c No online bookings (state)

- Boards: `f11-01c-no-online-bookings` (desktop, phone)
- Same screen, other messages:
  - F1: "No online bookings with this status." (a status chosen in the filter)

### f11-02 Cancel a booking

- Boards: `f11-02-cancel-booking-question` (desktop, phone)

### f11-03 Booking cancelled

- Boards: `f11-03-booking-cancelled` (desktop, phone)
- Sends: `booking-cancelled`

#### f11-03a The appointment could not be cancelled (failure)

- Boards: `f11-03a-cancel-failed` (desktop, phone)
- Proposal: The failure toast says in plain words what did not happen and what to do ("The appointment could not be cancelled", "Please try again in a moment."). Today it shows the API's text for 2 seconds. Code: map the failure to this sentence and keep the toast until it is closed.
- Same screen, other messages:
  - F2: error toast with the API's text (for example "Appointment not found")

### f11-04 Link a booking to a patient record

- Boards: `f11-04-link-to-a-patient` (desktop, phone)
- Same screen, other messages:
  - F4: a candidate without a file: its button is disabled and the row says "This patient record has no appointments file to link to." (shown on the second row)
  - "Create a new patient from this booking" opens the question "Create a patient and link?" (button "Create and link"), then the same toast "Linked to {name}" (F6: "The new patient record could not be found. Please try again." in the dialog notice)

#### f11-04a Looking for possible matches (state)

- Boards: `f11-04a-looking-for-matches` (desktop, phone)
- Same screen, other messages:
  - Search: "Searching..." under the search field while a search runs
  - Linking: the chosen row's button reads "Linking..."

#### f11-04b No possible match, no patient found (state)

- Boards: `f11-04b-no-matches` (desktop, phone)
- Same screen, other messages:
  - F3: "No patient found." after a search without a result (shown together with the empty matches here)

#### f11-04c The possible matches could not be loaded (failure)

- Boards: `f11-04c-matches-could-not-load` (desktop, phone)
- Proposal: Try again beside "The possible matches could not be loaded." Today it is a bare line with no way to retry except closing the dialog and opening it again. Code: refetch the matches query from the notice.

#### f11-04d The link was refused (failure)

- Boards: `f11-04d-link-refused` (desktop, phone)
- Same screen, other messages:
  - F5: "Only an online booking can be linked to a patient record"
  - F5: "You cannot link your own account to a patient record"
  - F5: "This booking is already in another patient record"
  - F5: "The account that made this booking is already linked to another patient record of this practice"
  - F5: "The link was removed while it was being made. Please try again."
  - F5: "This account has not confirmed its email address yet, so it cannot be linked to a patient record. Ask the patient to open the confirmation link we emailed them."
  - F5: "Whether this account confirmed its email address cannot be checked right now. Please try again in a moment."
  - F7: the duplicate-patient answer when a patient is created from the booking

### f11-05 Confirm the link

- Boards: `f11-05-link-question` (desktop, phone)

### f11-06 Account linked

- Boards: `f11-06-account-linked` (desktop, phone)
- Sends: `account-linked`

## f12 Calendar

The dentist sees the week or the day, moves between weeks, opens an appointment, and starts a new one from a free time by searching for the patient. Ends on the appointment form with the start filled in.

### f12-01 Calendar, week

- Boards: `f12-01-calendar` (desktop, phone, desktop dark, phone dark)

#### f12-01a Loading the appointments (state)

- Boards: `f12-01a-calendar-loading` (desktop, phone)

#### f12-01b The appointments could not be loaded (failure)

- Boards: `f12-01b-calendar-could-not-load` (desktop, phone)
- Proposal: Try again on the load error: "The appointments could not be loaded." gets a retry button. Today the notice has no action. Code: refetch the appointments from the notice.

#### f12-01c No working hours shown (state)

- Boards: `f12-01c-calendar-no-working-hours` (desktop, phone)
- Same screen, other messages:
  - F2: "You have no working hours on this day." / "You have no working hours on these days. Set them under Working hours." (same band, same button "Working hours")
  - F4: "There are more appointments than the calendar can show at once; only the first ones are shown." (same band, warning tone)
  - F5: "No appointments this week." (an empty week: the band says it and the grid stays, free times still work)

### f12-02 Calendar, day

- Boards: `f12-02-day-view` (desktop, phone)

#### f12-02a A closed day (state)

- Boards: `f12-02a-closed-day` (desktop, phone)
- Proposal: A click on closed time (a day off or hours outside your working hours) still starts an appointment, now with a warning in the dialog: "This time is outside your working hours." The dentist can go on. Today the click is accepted without a word. Code: compare the chosen start with the working hours and closed days the page already loads; show a warning Notice.
- Same screen, other messages:
  - F8: "Closed: {reason}" with another reason

### f12-03 Next week

- Boards: `f12-03-next-week` (desktop, phone)
- Same screen, other messages:
  - F9: an appointment that crosses midnight is drawn in a piece on each day

### f12-04 Open an appointment

- Boards: `f12-04-open-an-appointment` (desktop, phone)
- Same screen, other messages:
  - F7: "Unknown patient" in the block and the dialog when the patient is not known

#### f12-04a A practice appointment (state)

- Boards: `f12-04a-open-a-practice-appointment` (desktop, phone)
- Same screen, other messages:
  - F7: "The patient record could not be found." under the dialog when the record cannot be found (no "Patient record" or "Edit appointment")

### f12-05 New appointment from a free time

- Boards: `f12-05-new-appointment-dialog` (desktop, phone)

#### f12-05b A time outside the working hours (state)

- Boards: `f12-05b-new-appointment-closed-time` (desktop, phone)
- Proposal: A click on closed time (a day off or hours outside your working hours) still starts an appointment, now with a warning in the dialog: "This time is outside your working hours." The dentist can go on. Today the click is accepted without a word. Code: compare the chosen start with the working hours and closed days the page already loads; show a warning Notice.
- Same screen, other messages:
  - Also shown for a closed day and a time of a closed period

### f12-06 Patients found

- Boards: `f12-06-patients-found` (desktop, phone)

#### f12-06a No patient found (state)

- Boards: `f12-06a-no-patient-found` (desktop, phone)
- Proposal: "Add patient" in the new-appointment dialog keeps the chosen start time: the patient form says so, and after saving, the appointment form opens with that start. Today the start is lost and the dentist lands on a bare patient form. Code: pass startsAt on the add-patient link and navigate to the new patient's appointment form with it after saving.

#### f12-06b The patients could not be searched (failure)

- Boards: `f12-06b-patient-search-failed` (desktop, phone)

#### f12-06c Add patient, with the start kept (state)

- Boards: `f12-06c-add-patient-from-calendar` (desktop, phone)
- Proposal: "Add patient" in the new-appointment dialog keeps the chosen start time: the patient form says so, and after saving, the appointment form opens with that start. Today the start is lost and the dentist lands on a bare patient form. Code: pass startsAt on the add-patient link and navigate to the new patient's appointment form with it after saving.

### f12-07 Appointment form from the calendar

- Boards: `f12-07-appointment-form-from-calendar` (desktop, phone)

### f12-08 Appointment added

- Boards: `f12-08-appointment-added` (desktop, phone)

## f13 Practice set-up

A dentist opens the practice, the public profile, the working hours or the booking settings from the sidebar, changes something, saves, and sees every failure.

### f13-01 Practice

- Boards: `f13-01-practice` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

#### f13-01a Fields are not valid (failure)

- Boards: `f13-01a-field-errors` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.
- Same screen, other messages:
  - F4: Name must not exceed 100 characters
  - F4: Street must not exceed 200 characters (the same for Postal code, City and Country)
  - F5: a save the server refuses shows an error toast with the API's text (bottom right, red) and the form stays as it is; a duplicate practice name is unsure

#### f13-01b Practice saved (other ending)

- Boards: `f13-01b-practice-saved` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

#### f13-01c The account is not in a practice (state)

- Boards: `f13-01c-no-practice` (desktop, phone)
- Same screen, other messages:
  - F1 (public profile): No practice / Your account is not in a practice yet, so it cannot have a public profile. An administrator places accounts in a practice.
  - F1 (working hours): No practice / Your account is not in a practice yet, so it has no working hours. An administrator places accounts in a practice.
  - F2 (booking settings): No practice / Your account is not in a practice yet, so it has no booking settings. An administrator places accounts in a practice.

#### f13-01d The practice could not be loaded (failure)

- Boards: `f13-01d-could-not-load` (desktop, phone)
- Proposal: A page that could not be loaded says what happened and offers "Try again" (dead end 15 and the plain "could not be loaded" pages today). Code: the error state of the page's query gets a PageMessage action that refetches; for the two lists it also needs an error state, which they lack today.
- Same screen, other messages:
  - Public profile F2: Public profile / The profile could not be loaded.
  - Working hours F2: Working hours / Your working hours could not be loaded.
  - Booking settings F3: Booking settings / The settings could not be loaded.

#### f13-01e Loading (state)

- Boards: `f13-01e-loading` (desktop, phone)
- Same screen, other messages:
  - Every dashboard page of f13 shows this same full-page Loader while its data loads (public profile, working hours, booking settings).

### f13-02 Public profile and listing

- Boards: `f13-02-public-profile` (desktop, phone)
- Proposal: A link "See my public page" at the top of the public profile that opens the profile as patients see it. Code: one link to /doctors/<slug>, shown only while the profile is listed.

#### f13-02a A new profile (none saved yet) (state)

- Boards: `f13-02a-new-profile` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

#### f13-02b Profile saved (other ending)

- Boards: `f13-02b-profile-saved` (desktop, phone)
- Proposal: A link "See my public page" at the top of the public profile that opens the profile as patients see it. Code: one link to /doctors/<slug>, shown only while the profile is listed.

#### f13-02c Fields are not valid (failure)

- Boards: `f13-02c-field-errors` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.
- Same screen, other messages:
  - F3: Display name must not exceed 100 characters
  - F3: Bio must not exceed 2000 characters
  - F4: a field message from the server is put on its field and an error toast shows as well (4 seconds)

#### f13-02d Listing refused (practice suspended) (failure)

- Boards: `f13-02d-listing-refused` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

### f13-03 Working hours and closed days

- Boards: `f13-03-working-hours` (desktop, phone, desktop dark, phone dark)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

#### f13-03a Working hours saved (other ending)

- Boards: `f13-03a-hours-saved` (desktop, phone)
- Same screen, other messages:
  - Saving: while the call runs, the save button shows "Saving..." (Button loading state) and the page does not change.

#### f13-03b A range is not valid (failure)

- Boards: `f13-03b-range-errors` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.
- Same screen, other messages:
  - F4: the server's range errors ("The end must be after the start", "Ranges of one day must not overlap or touch; join them into one range", "Times must be on 5-minute clock times", at most 70 ranges) are placed on the ranges the same way, and an error toast shows for 4 seconds

#### f13-03c Booked appointments fall outside the new hours (state)

- Boards: `f13-03c-hours-warning` (desktop, phone)
- Proposal: Before saving working hours that leave booked appointments outside the new hours, a warning Notice names how many and lets the dentist go on or go back (dead end 25). Today nothing is checked and the appointments simply stay. Code: needs a server check that counts booked appointments outside the new week, returned before the save is confirmed.

#### f13-03d The closed period is not valid (failure)

- Boards: `f13-03d-closed-field-errors` (desktop, phone)
- Same screen, other messages:
  - F5: Choose the first day (the same place, under First day)
  - F5: Choose the last day (under Last day)
  - F5: a period longer than 366 days, more upcoming closed periods than allowed ("At most N upcoming closed periods") or a reason over 200 characters: the server's message goes on the field and an error toast shows for 4 seconds

#### f13-03e Booked appointments fall in the closed period (state)

- Boards: `f13-03e-closed-warning` (desktop, phone)
- Proposal: Before adding a closed period that holds booked appointments, a warning Notice names how many and lets the dentist go on or go back (dead end 25). Today nothing is checked. Code: needs a server check that counts booked appointments inside the period.

#### f13-03f Closed period added (other ending)

- Boards: `f13-03f-closed-added` (desktop, phone)

#### f13-03g Remove a closed period (state)

- Boards: `f13-03g-remove-closed` (desktop, phone)

#### f13-03h Closed period removed (other ending)

- Boards: `f13-03h-closed-removed` (desktop, phone)
- Same screen, other messages:
  - With no closed day left the list reads: No closed days.

#### f13-03i Read only (no right to change) (state)

- Boards: `f13-03i-read-only` (desktop, phone)
- Same screen, other messages:
  - Practice, public profile and booking settings are read only in the same way for an account without the right to write: the fields are disabled and the save button is not there.

### f13-04 Booking settings

- Boards: `f13-04-booking-settings` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

#### f13-04a Booking settings saved (other ending)

- Boards: `f13-04a-settings-saved` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

#### f13-04b A number is not valid (failure)

- Boards: `f13-04b-field-errors` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.
- Same screen, other messages:
  - F4: Choose a time zone (under Time zone)
  - F5: Unknown time zone (the server's message, under Time zone; an error toast shows for 4 seconds, and other server field messages are placed on their fields the same way)

#### f13-04c The practice is suspended (state)

- Boards: `f13-04c-practice-suspended` (desktop, phone)
- Proposal: A way back on the form: a secondary "Cancel" next to the save button that returns to the dashboard home. Today no dashboard form has a cancel or back button (dead end 20). Code: one link in the form's actions row.

## f14 Applications

An administrator opens the list of dentist applications, opens Omar Zouari's, approves or rejects it, and recovers from a half-finished approval.

### f14-01 The applications list

- Boards: `f14-01-applications` (desktop, phone)

#### f14-01d Menu open (phone) (state)

- Boards: `f14-01d-menu-open` (phone)
- Same screen, other messages:
  - On a phone the dashboard menu is a drawer over the page; an administrator's menu adds the Administration group. Every administrator phone board's menu button opens this board.

#### f14-01a Loading (state)

- Boards: `f14-01a-loading` (desktop, phone)
- Same screen, other messages:
  - All practices (f15) shows the same Loading data... state in its own table.

#### f14-01b No applications (state)

- Boards: `f14-01b-no-applications` (desktop, phone)

#### f14-01c The list could not be loaded (failure)

- Boards: `f14-01c-could-not-load` (desktop, phone)
- Proposal: A page that could not be loaded says what happened and offers "Try again" (dead end 15 and the plain "could not be loaded" pages today). Code: the error state of the page's query gets a PageMessage action that refetches; for the two lists it also needs an error state, which they lack today.
- Same screen, other messages:
  - F5 (applications): today a failed load shows "No applications."
  - All practices (f15): the same screen with the title "The practices could not be loaded" and the sentence "The list did not load, so it may not be empty. Try again."

### f14-02 Open an application

- Boards: `f14-02-application` (desktop, phone)
- Proposal: Rejecting an application asks for the reason in a dialog and confirms there, as approving already confirms (dead end 24). Today the page has a "Reason for rejection" field and a red Reject button with no confirmation. Code: move the existing field into a Dialog opened by Reject; same call, same validation. The application page has a "Applications" button that leads back to the list (dead end 20). Code: one link in the page header.

#### f14-02a The application is not found (failure)

- Boards: `f14-02a-not-found` (desktop, phone)

### f14-03 Approve

- Boards: `f14-03-approve-dialog` (desktop, phone)
- Sends: `doctor-application-approved`

#### f14-03a The role could not be granted: retry (failure)

- Boards: `f14-03a-role-not-granted` (desktop, phone)
- Same screen, other messages:
  - F3: 404 Application not found (an error toast; the page then shows f14-02a)
  - F3: 409 A rejected application cannot be approved (an error toast, then the page shows the Rejected state)
  - F3: 503 The application is approved, but its practice could not be created; retry (an error toast, 4 seconds; the page refreshes its state)

### f14-04 Approved

- Boards: `f14-04-approved` (desktop, phone)
- Sends: `doctor-application-approved`

### f14-05 Reject

- Boards: `f14-05-reject-dialog` (desktop, phone)
- Sends: `doctor-application-refused`
- Proposal: Rejecting an application asks for the reason in a dialog and confirms there, as approving already confirms (dead end 24). Today the page has a "Reason for rejection" field and a red Reject button with no confirmation. Code: move the existing field into a Dialog opened by Reject; same call, same validation.

#### f14-05a No reason given (failure)

- Boards: `f14-05a-reason-required` (desktop, phone)
- Proposal: Rejecting an application asks for the reason in a dialog and confirms there, as approving already confirms (dead end 24). Today the page has a "Reason for rejection" field and a red Reject button with no confirmation. Code: move the existing field into a Dialog opened by Reject; same call, same validation.
- Same screen, other messages:
  - F2: The reason must not exceed 1000 characters (the same place, under the reason)
  - F4: Only a pending application can be rejected (an error toast, 4 seconds; the page then shows the decided state)

### f14-06 Rejected

- Boards: `f14-06-rejected` (desktop, phone)
- Sends: `doctor-application-refused`
- Proposal: Rejecting an application asks for the reason in a dialog and confirms there, as approving already confirms (dead end 24). Today the page has a "Reason for rejection" field and a red Reject button with no confirmation. Code: move the existing field into a Dialog opened by Reject; same call, same validation.

## f15 All practices

An administrator sees every practice, suspends one and reactivates another, and retries when online booking was not updated.

### f15-01 All practices

- Boards: `f15-01-all-practices` (desktop, phone)

### f15-02 Suspend

- Boards: `f15-02-suspend-dialog` (desktop, phone)

### f15-03 Suspended

- Boards: `f15-03-suspended` (desktop, phone)

#### f15-03a Online booking was not updated: Retry (failure)

- Boards: `f15-03a-booking-not-updated` (desktop, phone)

### f15-04 Reactivate

- Boards: `f15-04-reactivated` (desktop, phone)

## em Emails

One email layout in the Clinical calm look for all fourteen emails, shown with the layout's anatomy and three samples (confirm your address, booking confirmed, reminder) on desktop and phone, plus an Arial fallback and a dark-client rendering.

### em-01 The layout

- Boards: `em-01-layout` (desktop)

### em-02 Confirm your address

- Boards: `em-02-confirm-email` (desktop, phone)
- Sends: `email-confirmation`

### em-03 Booking confirmed

- Boards: `em-03-booking-confirmed` (desktop, phone)
- Sends: `booking-confirmed`

### em-04 Appointment reminder

- Boards: `em-04-reminder` (desktop, phone)
- Sends: `appointment-reminder`

### em-05 Fallback in Arial

- Boards: `em-05-fallback-arial` (desktop)

### em-06 Dark mail client

- Boards: `em-06-dark-client` (desktop)
