"use client";

import { ButtonLink, PageMessage, PatientShellPage, useIsPhone, useLinkComponent } from "@nizar-repo/ui";
import { cx } from "@nizar-repo/ui/src/utils/classNames";

import { doctorChoiceHref } from "helpers/booking";

/** The column of /book (boards f03-05 to f03-06): the form's width, the page's title, then the step. */
export const BookLayout = ({ children }: { children: React.ReactNode }) => {
  const phone = useIsPhone();
  return (
    <PatientShellPage width="form" className="gap-5 desktop:gap-6">
      <h1 className={cx(phone ? "text-section-phone" : "text-section", "m-0")}>Book an appointment</h1>
      {children}
    </PatientShellPage>
  );
};

/** Why a /book address cannot be booked (board f03-05f and its other messages). */
export type Unavailable =
  | { kind: "invalid" }
  | { kind: "doctor-gone" }
  | { kind: "booking-gone"; slug: string };

const MESSAGES = {
  invalid: { title: "This booking link is not valid", text: "Pick a time on a dentist's page." },
  "doctor-gone": { title: "This dentist is not available for online booking any more", text: undefined },
  "booking-gone": {
    title: "This booking is not available any more",
    text: "Pick a reason and a time again, or call the practice.",
  },
} as const;

/** The card that takes the booking's place, with its one way on. */
export const BookingUnavailable = ({ reason }: { reason: Unavailable }) => {
  const Link = useLinkComponent();
  const phone = useIsPhone();
  const { title, text } = MESSAGES[reason.kind];
  const size = phone ? "lg" : "md";
  return (
    <BookLayout>
      <PageMessage
        headingLevel={2}
        icon="calendar"
        title={title}
        text={text}
        actions={
          reason.kind === "booking-gone" ? (
            <ButtonLink as={Link} href={doctorChoiceHref(reason.slug)} size={size} full={phone}>
              Back to the dentist&apos;s page
            </ButtonLink>
          ) : (
            <ButtonLink as={Link} href="/doctors" icon="search" size={size} full={phone}>
              Find a dentist
            </ButtonLink>
          )
        }
      />
    </BookLayout>
  );
};
