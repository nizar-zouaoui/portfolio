import type { Gallery } from "./types";
import Button from "../components/Button";
import ButtonLink from "../components/Button/ButtonLink";
import { CardRow } from "../components/Card";
import PageMessage from "../components/PageMessage";

const doctorNotFound = (
  <PageMessage
    icon="search"
    title="Doctor not found"
    text="This page does not exist, or the dentist is not listed in the doctor search at the moment."
    actions={<ButtonLink href="#">Search for a dentist</ButtonLink>}
  />
);

const waitingForAccess = (
  <PageMessage
    tone="warning"
    title="Waiting for access"
    text={
      <>
        Your account <strong>nadia.ferchichi@example.test</strong> has been created, but it cannot open the clinic
        yet. An administrator has to grant it access first.
      </>
    }
    actions={
      <>
        <Button type="button" variant="secondary">Check again</Button>
        <Button type="button">Sign out</Button>
      </>
    }
    foot="Once access is granted, choose Check again, or sign in again."
  />
);

export const gallery: Gallery = {
  root: "dn-message",
  items: [
    doctorNotFound,
    <PageMessage
      tone="success"
      headingLevel={2}
      title="Your password has been changed"
      text="Every device was signed out. Sign in with your new password."
      actions={<ButtonLink href="#">Sign in</ButtonLink>}
    />,
    <PageMessage
      tone="error"
      headingLevel={2}
      title="This link did not work"
      text="This link does not work any more. It may have been used already, have expired, or have been replaced by a newer one. You can ask for a new link."
      actions={<Button type="button">Send me a new link</Button>}
      status="If there is an address to confirm, a new link is on its way. Check your inbox."
    />,
    waitingForAccess,
    <PageMessage
      plain
      icon="calendar"
      headingLevel={2}
      title="This booking link is not valid"
      text="Pick a time on a dentist's page."
      actions={<ButtonLink href="#">Find a dentist</ButtonLink>}
    />,
    <PageMessage
      tone="info"
      icon="office-building"
      title="No practice"
      text="Your account is not in a practice yet. An administrator places accounts in a practice."
    />,
    // With details and a foot line
    <PageMessage
      tone="success"
      headingLevel={2}
      title="Your appointment is booked"
      details={
        <>
          <CardRow term="Dentist">Dr. Amira Ben Salah</CardRow>
          <CardRow term="Practice">Clinique Dentaire du Lac, 12 Avenue Habib Bourguiba, 1000 Tunis</CardRow>
          <CardRow term="Reason">Check-up and cleaning (30 minutes)</CardRow>
          <CardRow term="Time">Thu 17 Dec 2026, 10:00 (Africa/Tunis)</CardRow>
          <CardRow term="Price">40 DT, paid at the practice</CardRow>
        </>
      }
      actions={<ButtonLink href="#">My appointments</ButtonLink>}
      foot="You can cancel it online until Wed 16 Dec 2026, 10:00."
    />,
    // Left aligned
    <PageMessage
      tone="error"
      start
      headingLevel={2}
      title="Your application was rejected"
      quote={{
        label: "Reason given by the administrator:",
        text: "The licence number could not be found in the dentists' register. Please check it and apply again.",
      }}
      foot="You can correct the details below and apply again."
    />,
    <PageMessage
      tone="warning"
      start
      headingLevel={2}
      title="Your application is under review"
      text="An administrator checks your details. You get an email when it is decided."
      details={
        <>
          <CardRow term="Practice name">Cabinet Sourire de Carthage</CardRow>
          <CardRow term="City">Carthage</CardRow>
          <CardRow term="Licence number">TN-DR-SA-2041</CardRow>
          <CardRow term="Sent on">Mon 14 Dec 2026</CardRow>
        </>
      }
    />,
    // Phone
    waitingForAccess,
    // Dark theme
    waitingForAccess,
    doctorNotFound,
  ],
};
