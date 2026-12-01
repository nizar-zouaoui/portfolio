"use client";
import { FormEvent, useEffect, useRef, useState } from "react";

import { Button } from "@nizar-repo/ui";
import ConfirmEmailPrompt from "Components/EmailConfirmation/ConfirmEmailPrompt";

import Link from "next/link";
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
  zoneLabel,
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

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
    <dd className="text-gray-900 dark:text-white mt-1">{children}</dd>
  </div>
);

/**
 * The confirmation step of a booking: checks the account's profile first
 * (an incomplete one is sent to /profile and comes back here), shows the
 * doctor, practice, reason, time and price, takes an optional note, and
 * books. A time taken meanwhile (409) shows the message and the day's free
 * times again to pick another.
 */
const BookingConfirmation = ({ doctor, act, timezone, at: initialAt }: Props) => {
  const router = useRouter();
  // The profile is checked once, when the step opens.
  const routerRef = useRef(router);
  const [at, setAt] = useState(initialAt);
  const [step, setStep] = useState<Step>({ kind: "checking" });
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);
  // The account's address is not confirmed (403): what to do instead of the error.
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [otherTimes, setOtherTimes] = useState<string[] | null>(null);

  const here = bookHref({ slug: doctor.slug, actId: act.id, at });
  const toProfile = () => router.replace(withReturnPath("/profile", here));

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
  }, [doctor.slug, act.id, initialAt]);

  const loadOtherTimes = async (start: string) => {
    const day = localDate(new Date(start), timezone);
    const result = await fetchFreeSlots(doctor.doctorId, act.id, day, 1);
    setOtherTimes(result.ok ? result.value : []);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setConflict(null);
    setNeedsConfirmation(false);
    // A 403 for an unconfirmed address is retried once after a renewal by
    // helpers/sessionFetch, in case it was confirmed meanwhile.
    const result = await bookAppointment({
      doctorId: doctor.doctorId,
      actId: act.id,
      startsAt: at,
      ...(note.trim() && { patientNote: note.trim() }),
    });
    setSending(false);
    if (result.ok) {
      setStep({ kind: "booked", appointment: result.value });
      return;
    }
    if (isNotConfirmedFailure(result)) {
      setNeedsConfirmation(true);
      return;
    }
    if (result.status === 409 && result.code === PROFILE_INCOMPLETE_CODE) {
      toProfile();
      return;
    }
    if (result.status === 409 && /no longer available/i.test(result.message)) {
      setConflict(result.message);
      await loadOtherTimes(at);
      return;
    }
    setConflict(result.message);
  };

  const pickOther = (time: string) => {
    setAt(time);
    setConflict(null);
    setOtherTimes(null);
    window.history.replaceState(null, "", bookHref({ slug: doctor.slug, actId: act.id, at: time }));
  };

  if (step.kind === "checking") return <p>Checking your profile...</p>;
  if (step.kind === "failed")
    return (
      <p role="alert" className="text-error-600 dark:text-error-400">
        {step.message}
      </p>
    );

  const details = (start: string) => (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Detail label="Dentist">{doctorName(doctor)}</Detail>
      <Detail label="Practice">
        {doctor.practice.name}
        {practiceAddress(doctor.practice) && (
          <span className="block text-sm text-gray-600 dark:text-gray-400">
            {practiceAddress(doctor.practice)}
          </span>
        )}
      </Detail>
      <Detail label="Reason">
        {act.name} ({minutesLabel(act.durationMinutes)})
      </Detail>
      <Detail label="Time">
        {formatDateTime(start, timezone)}
        <span className="block text-sm text-gray-600 dark:text-gray-400">
          {zoneLabel(timezone, new Date(start))}
        </span>
      </Detail>
      <Detail label="Price">{formatPrice(act.price)}, paid at the practice</Detail>
    </dl>
  );

  if (step.kind === "booked")
    return (
      <section aria-labelledby="booked-heading" className="unified-card p-8 space-y-6">
        <h2 id="booked-heading" className="text-2xl font-semibold text-gray-900 dark:text-white">
          Your appointment is booked
        </h2>
        {details(step.appointment.startsAt)}
        {step.appointment.cancelUntil && (
          <p className="text-sm text-gray-700 dark:text-gray-300">
            You can cancel it online until {formatDateTime(step.appointment.cancelUntil, timezone)}.
          </p>
        )}
        <Link href="/appointments" className="text-primary-600 dark:text-primary-400 font-medium">
          My appointments
        </Link>
      </section>
    );

  return (
    <form onSubmit={onSubmit} aria-labelledby="confirm-heading" className="unified-card p-8 space-y-6">
      <h2 id="confirm-heading" className="text-2xl font-semibold text-gray-900 dark:text-white">
        Confirm your booking
      </h2>
      {details(at)}
      <div className="space-y-1">
        <label htmlFor="booking-note" className="block text-sm font-medium text-gray-800 dark:text-gray-200">
          Note for the practice (optional)
        </label>
        <textarea
          id="booking-note"
          rows={3}
          maxLength={PATIENT_NOTE_MAX}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="w-full rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-zinc-800 px-4 py-2 text-gray-900 dark:text-white"
        />
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {note.length} / {PATIENT_NOTE_MAX} characters. Only the practice reads it.
        </p>
      </div>

      {needsConfirmation && <ConfirmEmailPrompt action="book" />}

      {conflict && (
        <div role="alert" className="space-y-3">
          <p className="text-error-600 dark:text-error-400">{conflict}</p>
          {otherTimes && otherTimes.length > 0 && (
            <div className="space-y-2">
              <p className="text-gray-800 dark:text-gray-200">Free times that day:</p>
              <div className="flex flex-wrap gap-2">
                {otherTimes.map((time) => (
                  <button
                    key={time}
                    type="button"
                    onClick={() => pickOther(time)}
                    className="px-3 py-2 rounded-lg border border-primary-300 text-primary-700 dark:text-primary-300"
                  >
                    {formatTime(time, timezone)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {otherTimes && otherTimes.length === 0 && (
            <p className="text-gray-800 dark:text-gray-200">No other free time that day.</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant={sending ? "outline" : "primary"} disabled={sending}>
          {sending ? "Booking..." : "Confirm booking"}
        </Button>
        <Link
          href={doctorChoiceHref(doctor.slug, act.id, at)}
          className="text-primary-600 dark:text-primary-400 font-medium"
        >
          Choose another time
        </Link>
      </div>
    </form>
  );
};

export default BookingConfirmation;
