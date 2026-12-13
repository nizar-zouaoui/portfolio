"use client";

import React from "react";

import Avatar from "../Avatar";
import Button from "../Button";
import ButtonLink from "../Button/ButtonLink";
import Chip, { ChipGroup } from "../Chip";
import EmptyState from "../EmptyState";
import { useLinkComponent } from "../links";
import { LoaderInline } from "../Loader";
import { cx } from "../../utils/classNames";
import { useControllable } from "../../utils/controlled";

/** A time of the day: its value (an ISO time), its words, taken or free. */
export type BookingTime = {
  value: string;
  /** "10:00". */
  label: string;
  /** The long form for the summary: "Tue 15 Dec 2026, 10:00". */
  longLabel?: string;
  /** Booked by someone else: shown, struck through, not choosable. */
  taken?: boolean;
};

export type BookingCardLabels = {
  continue: React.ReactNode;
  pickATime: React.ReactNode;
  loading: React.ReactNode;
  empty: React.ReactNode;
  signIn: React.ReactNode;
  signUp: React.ReactNode;
  /** "Book an appointment with Dr. Amira Ben Salah". */
  section: (doctor: string) => string;
  /** "Free times on Tuesday 15 December". */
  times: (day: string) => string;
  /** "You picked Tue 15 Dec 2026, 10:00 for Check-up and cleaning." */
  picked: (time: string, reason?: string) => React.ReactNode;
};

const DEFAULT_LABELS: BookingCardLabels = {
  continue: "Continue to book",
  pickATime: "Pick a time to continue.",
  loading: "Loading the free times...",
  empty: "No free time this day. Pick another day, or call the practice.",
  signIn: "Sign in to book",
  signUp: "Create account",
  section: (doctor) => `Book an appointment with ${doctor}`,
  times: (day) => `Free times on ${day}`,
  picked: (time, reason) => (reason ? `You picked ${time} for ${reason}.` : `You picked ${time}.`),
};

export type BookingCardProps = Omit<React.HTMLAttributes<HTMLElement>, "onChange" | "defaultValue"> & {
  doctor: {
    name: string;
    specialities?: React.ReactNode;
    /** The avatar's letters when they are not the name's first two. */
    initials?: string;
  };
  /** The day shown: "Tuesday 15 December". */
  day: string;
  times: readonly BookingTime[];
  /** The picked time's value (held by the caller), or its own state from `defaultValue`. */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  /** The reason for the visit, for the summary: "Check-up and cleaning". */
  reason?: string;
  /** The free times are on their way. */
  loading?: boolean;
  /** "Continue to book" (signed in). */
  onContinue?: (value: string) => void;
  /** Signed out: "Sign in to book" and "Create account" replace the button. */
  signedOut?: { signInHref: string; signUpHref: string };
  labels?: Partial<BookingCardLabels>;
};

/**
 * The booking piece (`dn-booking`): the dentist, a day, its free times as
 * chips (one pick at a time, taken times struck through), the summary of the
 * pick (a polite live region) and "Continue to book", disabled until a time
 * is picked.
 */
const BookingCard = ({
  doctor,
  day,
  times,
  value: valueProp,
  defaultValue = null,
  onChange,
  reason,
  loading = false,
  onContinue,
  signedOut,
  labels: given,
  className,
  ...rest
}: BookingCardProps) => {
  const labels = { ...DEFAULT_LABELS, ...given };
  const Link = useLinkComponent();
  const [value, setValue] = useControllable<string | null>(valueProp, defaultValue, onChange);
  const picked = loading ? undefined : times.find((time) => time.value === value && !time.taken);
  const empty = !loading && times.length === 0;

  return (
    <section className={cx("dn-booking", className)} aria-label={labels.section(doctor.name)} {...rest}>
      <header className="dn-booking__doctor">
        <Avatar name={doctor.name} initials={doctor.initials} size="xl" />
        <div>
          <h3 className="dn-booking__name">{doctor.name}</h3>
          {doctor.specialities !== undefined && doctor.specialities !== null && (
            <p className="dn-booking__specialities">{doctor.specialities}</p>
          )}
        </div>
      </header>
      <div className="dn-booking__rule" role="presentation"></div>
      <h4 className="dn-booking__day">{day}</h4>
      {loading ? (
        <div className="dn-booking__state">
          <LoaderInline>{labels.loading}</LoaderInline>
        </div>
      ) : empty ? (
        <div className="dn-booking__state">
          <EmptyState compact icon="calendar">
            {labels.empty}
          </EmptyState>
        </div>
      ) : (
        <>
          <ChipGroup layout="grid" label={labels.times(day)}>
            {times.map((time) => (
              <Chip
                key={time.value}
                selected={time.value === picked?.value}
                disabled={time.taken || undefined}
                onClick={() => setValue(time.value === picked?.value ? null : time.value)}
              >
                {time.label}
              </Chip>
            ))}
          </ChipGroup>
          <p className="dn-booking__summary" aria-live="polite">
            {picked ? labels.picked(picked.longLabel ?? picked.label, reason) : labels.pickATime}
          </p>
        </>
      )}
      {signedOut ? (
        <>
          <ButtonLink as={Link} href={signedOut.signInHref} size="lg" full disabled={!picked}>
            {labels.signIn}
          </ButtonLink>
          <ButtonLink as={Link} href={signedOut.signUpHref} variant="secondary" size="lg" full>
            {labels.signUp}
          </ButtonLink>
        </>
      ) : (
        <Button
          type="button"
          size="lg"
          full
          disabled={!picked}
          onClick={() => {
            if (picked) onContinue?.(picked.value);
          }}
        >
          {labels.continue}
        </Button>
      )}
    </section>
  );
};

export default BookingCard;
