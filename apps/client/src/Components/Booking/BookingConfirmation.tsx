"use client";
import { FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";

import {
  Button,
  ButtonLink,
  Card,
  CardRow,
  characterCount,
  Field,
  LoaderInline,
  Notice,
  PageMessage,
  SlotsFrame,
  SlotTimes,
  TextareaField,
  useIsPhone,
  useLinkComponent,
} from "@nizar-repo/ui";
import { cx } from "@nizar-repo/ui/src/utils/classNames";
import ConfirmEmailPrompt from "Components/EmailConfirmation/ConfirmEmailPrompt";

import { useRouter } from "next/navigation";

import {
  BookableAct,
  bookHref,
  doctorChoiceHref,
  formatDateTime,
  formatPrice,
  formatTime,
  localDate,
  minutesLabel,
  PATIENT_NOTE_MAX,
  PatientAppointment,
  PROFILE_INCOMPLETE_CODE,
} from "helpers/booking";
import { doctorName, practiceAddress, PublicDoctor } from "helpers/doctors";
import { isNotConfirmedFailure } from "helpers/emailConfirmation";
import { bookAppointment, fetchFreeSlots, fetchProfile } from "helpers/patientClient";
import { isProfileComplete } from "helpers/profile";
import { withReturnPath } from "helpers/returnPath";

type Props = {
  doctor: PublicDoctor;
  act: BookableAct;
  timezone: string;
  /** The chosen start (UTC ISO). */
  at: string;
};

type Step =
  | { kind: "checking" }
  | { kind: "ready" }
  | { kind: "booked"; appointment: PatientAppointment }
  | { kind: "failed"; message: string };

/** What the server's refusal of a booking means for the page. */
type Refusal =
  | { kind: "taken"; message: string; times: string[] | null }
  | { kind: "limit"; message: string }
  | { kind: "other"; message: string };

export const BOOKING_NOT_AVAILABLE =
  "Online booking is not available for this dentist right now. Please call the practice.";
export const NO_OTHER_TIME = "No other free time that day.";

/** The API's words for a refusal, in plain words where the raw ones say nothing (proposal P3). */
export const refusalMessage = (status: number, message: string) =>
  status === 404 && /^booking not available$/i.test(message.trim()) ? BOOKING_NOT_AVAILABLE : message;

const Sub = ({ children }: { children: React.ReactNode }) => (
  <span className="text-small text-text-muted block">{children}</span>
);

/**
 * The confirmation step of a booking (boards f03-05 to f03-06): checks the
 * account's profile first (an incomplete one is sent to /profile and comes
 * back here), shows the dentist, practice, reason, time and price, takes an
 * optional note, and books. A time taken meanwhile (409) shows the message
 * and the day's free times again to pick another; the limit of upcoming
 * bookings leads to My appointments (proposal P3).
 */
const BookingConfirmation = ({ doctor, act, timezone, at: initialAt }: Props) => {
  const router = useRouter();
  const Link = useLinkComponent();
  const phone = useIsPhone();
  const formTitle = useId();
  // The profile is checked when the step opens (and again on "Try again").
  const routerRef = useRef(router);
  const [checks, setChecks] = useState(0);
  const [at, setAt] = useState(initialAt);
  const [step, setStep] = useState<Step>({ kind: "checking" });
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  // The account's address is not confirmed (403): what to do instead of the error.
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const here = bookHref({ slug: doctor.slug, actId: act.id, at });
  const size = phone ? "lg" : "md";

  useEffect(() => {
    let cancelled = false;
    void fetchProfile().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setStep({ kind: "failed", message: result.message });
        return;
      }
      if (!isProfileComplete(result.value)) {
        routerRef.current.replace(
          withReturnPath("/profile", bookHref({ slug: doctor.slug, actId: act.id, at: initialAt }))
        );
        return;
      }
      setStep({ kind: "ready" });
    });
    return () => {
      cancelled = true;
    };
  }, [doctor.slug, act.id, initialAt, checks]);

  const otherTimes = useCallback(
    async (start: string) => {
      const day = localDate(new Date(start), timezone);
      const result = await fetchFreeSlots(doctor.doctorId, act.id, day, 1);
      // That day's times only, without the one just refused.
      return result.ok
        ? result.value.filter((time) => time !== start && localDate(new Date(time), timezone) === day)
        : [];
    },
    [doctor.doctorId, act.id, timezone]
  );

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setRefusal(null);
    setNeedsConfirmation(false);
    // A 403 for an unconfirmed address is retried once after a renewal by
    // helpers/sessionFetch, in case it was confirmed meanwhile.
    const result = await bookAppointment({
      doctorId: doctor.doctorId,
      actId: act.id,
      startsAt: at,
      ...(note.trim() && { patientNote: note.trim() }),
    });
    if (result.ok) {
      setSending(false);
      setStep({ kind: "booked", appointment: result.value });
      return;
    }
    if (isNotConfirmedFailure(result)) {
      setSending(false);
      setNeedsConfirmation(true);
      return;
    }
    if (result.status === 409 && result.code === PROFILE_INCOMPLETE_CODE) {
      router.replace(withReturnPath("/profile", here));
      return;
    }
    if (result.status === 409 && /no longer available/i.test(result.message)) {
      const times = await otherTimes(at);
      setSending(false);
      setRefusal({ kind: "taken", message: result.message, times });
      return;
    }
    setSending(false);
    if (result.status === 409 && /upcoming online bookings/i.test(result.message))
      setRefusal({ kind: "limit", message: result.message });
    else setRefusal({ kind: "other", message: refusalMessage(result.status, result.message) });
  };

  const pickOther = (time: string) => {
    setAt(time);
    setRefusal(null);
    window.history.replaceState(null, "", bookHref({ slug: doctor.slug, actId: act.id, at: time }));
  };

  if (step.kind === "checking")
    return (
      <Card className="flex min-h-[160px] items-center justify-center">
        <LoaderInline>Checking your profile...</LoaderInline>
      </Card>
    );

  if (step.kind === "failed")
    return (
      <PageMessage
        headingLevel={2}
        tone="error"
        role="alert"
        title={step.message}
        actions={
          <Button
            type="button"
            size={size}
            full={phone}
            onClick={() => {
              setStep({ kind: "checking" });
              setChecks((count) => count + 1);
            }}
          >
            Try again
          </Button>
        }
      />
    );

  const address = practiceAddress(doctor.practice);
  const reason = `${act.name} (${minutesLabel(act.durationMinutes)})`;
  const price = `${formatPrice(act.price)}, paid at the practice`;

  if (step.kind === "booked") {
    const { appointment } = step;
    return (
      <PageMessage
        headingLevel={2}
        tone="success"
        role="status"
        title="Your appointment is booked"
        details={
          <>
            <CardRow term="Dentist">{doctorName(doctor)}</CardRow>
            <CardRow term="Practice">{[doctor.practice.name, address].filter(Boolean).join(", ")}</CardRow>
            <CardRow term="Reason">{reason}</CardRow>
            <CardRow term="Time">
              {formatDateTime(appointment.startsAt, timezone)} ({timezone})
            </CardRow>
            <CardRow term="Price">{price}</CardRow>
          </>
        }
        actions={
          <ButtonLink as={Link} href="/appointments" icon="calendar-check" size={size} full={phone}>
            My appointments
          </ButtonLink>
        }
        foot={
          appointment.cancelUntil
            ? `You can cancel it online until ${formatDateTime(appointment.cancelUntil, timezone)}.`
            : undefined
        }
      />
    );
  }

  const noticeAction = phone ? "lg" : "sm";

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby={formTitle}>
      <Card className="flex flex-col gap-6">
        <h2 id={formTitle} className="text-card-title m-0">
          Confirm your booking
        </h2>
        <dl className="m-0">
          <CardRow term="Dentist">{doctorName(doctor)}</CardRow>
          <CardRow term="Practice">
            {doctor.practice.name}
            {address && <Sub>{address}</Sub>}
          </CardRow>
          <CardRow term="Reason">{reason}</CardRow>
          <CardRow term="Time">
            {formatDateTime(at, timezone)}
            <Sub>{timezone}</Sub>
          </CardRow>
          <CardRow term="Price">{price}</CardRow>
        </dl>
        <Field
          id="booking-note"
          label="Note for the practice (optional)"
          help="Only the practice reads it."
          count={characterCount(note, PATIENT_NOTE_MAX)}
        >
          <TextareaField
            id="booking-note"
            rows={3}
            maxLength={PATIENT_NOTE_MAX}
            value={note}
            aria-describedby="booking-note-meta"
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>

        {needsConfirmation && <ConfirmEmailPrompt action="book" />}

        {refusal?.kind === "taken" && (
          <div role="alert" className="flex flex-col gap-3">
            <Notice tone="error" title={refusal.message} />
            {refusal.times && refusal.times.length > 0 ? (
              <SlotsFrame label="Free times that day">
                <p className="text-ui m-0">Free times that day:</p>
                <SlotTimes
                  times={refusal.times.map((time) => ({ value: time, label: formatTime(time, timezone) }))}
                  onPick={pickOther}
                />
              </SlotsFrame>
            ) : (
              <p className="text-ui m-0">{NO_OTHER_TIME}</p>
            )}
          </div>
        )}
        {refusal?.kind === "limit" && (
          <Notice
            tone="error"
            role="alert"
            title={refusal.message}
            actions={
              <ButtonLink as={Link} href="/appointments" variant="secondary" size={noticeAction}>
                My appointments
              </ButtonLink>
            }
          />
        )}
        {refusal?.kind === "other" && <Notice tone="error" role="alert" title={refusal.message} />}

        <div className={cx("flex gap-3", phone ? "flex-col-reverse gap-2.5" : "flex-wrap items-center")}>
          <ButtonLink
            as={Link}
            href={doctorChoiceHref(doctor.slug, act.id, at)}
            variant="quiet"
            size={size}
            full={phone}
          >
            Choose another time
          </ButtonLink>
          <Button type="submit" size={size} full={phone} loading={sending} loadingLabel="Booking...">
            Confirm booking
          </Button>
        </div>
      </Card>
    </form>
  );
};

export default BookingConfirmation;
