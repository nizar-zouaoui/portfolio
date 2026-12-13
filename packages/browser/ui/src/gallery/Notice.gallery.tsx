import type { Gallery } from "./types";
import Button from "../components/Button";
import ButtonLink from "../components/Button/ButtonLink";
import Icon from "../components/Icon";
import Notice from "../components/Notice";

const restore = (
  <Button type="button" variant="secondary" size="sm" icon={<Icon name="restore" size="sm" />}>
    Restore
  </Button>
);

export const gallery: Gallery = {
  root: "dn-notice",
  items: [
    // Four tones, with a title and an action
    <Notice
      tone="info"
      role="status"
      title="Linked to an online account"
      actions={<Button type="button" variant="secondary" size="sm">Unlink</Button>}
    >
      Account: nadia.ferchichi@example.test · linked by amira.bensalah@example.test
    </Notice>,
    <Notice
      tone="success"
      role="status"
      title="Your appointment is booked"
      actions={<ButtonLink href="#" variant="secondary" size="sm">My appointments</ButtonLink>}
    >
      You can cancel it online until Mon 14 Dec 2026, 09:00.
    </Notice>,
    <Notice tone="warning" role="alert" title="Archived patient" actions={restore}>
      Archived patients keep their medical history, appointments and online account link.
    </Notice>,
    <Notice
      tone="error"
      role="alert"
      title="The online bookings could not be loaded."
      actions={<Button type="button" variant="secondary" size="sm">Try again</Button>}
    />,
    // The other forms
    <Notice tone="info" role="status">
      Practices can be reactivated at any time.
    </Notice>,
    <Notice tone="warning" role="alert" icon={false} title="Archived patient">
      Archived patients keep their medical history, appointments and online account link.
    </Notice>,
    <Notice
      tone="success"
      role="status"
      title="Your appointment is booked"
      actions={
        <>
          <ButtonLink href="#" variant="secondary" size="sm">My appointments</ButtonLink>
          <ButtonLink href="#" variant="quiet" size="sm">Find a dentist</ButtonLink>
        </>
      }
    />,
    // Bar
    <Notice
      tone="warning"
      variant="bar"
      role="alert"
      title="Please confirm your email address."
      actions={<Button type="button" variant="secondary" size="sm">Send the link again</Button>}
    >
      We sent a link to nadia.ferchichi@example.test. Until you open it, you cannot book online, have your account
      linked to your patient record, or apply as a dentist.
    </Notice>,
    // Dark theme
    <Notice tone="info" role="status" title="Linked to an online account">
      Account: nadia.ferchichi@example.test
    </Notice>,
    <Notice tone="success" role="status" title="Your appointment is booked">
      You can cancel it online until Mon 14 Dec 2026, 09:00.
    </Notice>,
    <Notice tone="warning" role="alert" title="Archived patient" actions={restore}>
      Archived patients keep their medical history.
    </Notice>,
    <Notice tone="error" role="alert" title="The online bookings could not be loaded." />,
    <Notice
      tone="warning"
      variant="bar"
      role="alert"
      title="Please confirm your email address."
      actions={<Button type="button" variant="secondary" size="sm">Send the link again</Button>}
    >
      We sent a link to nadia.ferchichi@example.test.
    </Notice>,
  ],
};
