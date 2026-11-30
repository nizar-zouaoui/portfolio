"use client";
import { useEffect, useMemo, useState } from "react";

import Link from "next/link";

import { useAuthStatus } from "hooks/useAuthStatus";
import {
  addDays,
  bookHref,
  BookingInfo,
  daysBetween,
  formatDateTime,
  formatDay,
  formatPrice,
  formatTime,
  localDate,
  minutesLabel,
  slotsByDay,
  WEEK_DAYS,
  zoneLabel,
} from "helpers/booking";
import { fetchFreeSlots } from "helpers/patientClient";
import { loginHref, signUpHref } from "helpers/returnPath";

export type BookingDoctor = { doctorId: string; slug: string };

type Props = {
  doctor: BookingDoctor;
  info: BookingInfo;
  /** A choice carried in the address (?act=&at=), already checked for shape. */
  preselect?: { actId?: string; at?: string };
  /** The current instant (tests pass a fixed one). */
  now?: Date;
};

type SlotsState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; slots: string[] };

const chip =
  "px-3 py-2 rounded-lg border text-sm font-medium transition-colors border-primary-300 dark:border-primary-700 text-primary-700 dark:text-primary-300 hover:bg-primary-50 dark:hover:bg-primary-900/30";
const chipSelected = "bg-primary-600 text-white border-primary-600 hover:bg-primary-600";
const linkButton =
  "inline-flex items-center justify-center px-5 py-2.5 rounded-lg font-medium bg-primary-600 text-white hover:bg-primary-700";
const outlineLink =
  "inline-flex items-center justify-center px-5 py-2.5 rounded-lg font-medium border border-primary-600 text-primary-700 dark:text-primary-300";

/**
 * "Book an appointment" on a doctor's page: pick a reason (a bookable act,
 * with its duration and price), browse a week at a time within the
 * practice's horizon, pick a free time (shown in the practice's time zone,
 * named). A signed-out visitor gets this far and is then sent to log in or
 * sign up, with the choice carried in the address; a signed-in account goes
 * on to the confirmation step (/book).
 */
const BookingSection = ({ doctor, info, preselect = {}, now }: Props) => {
  const hasSession = useAuthStatus();
  const { timezone, horizonDays, acts } = info;
  const today = useMemo(() => localDate(now ?? new Date(), timezone), [now, timezone]);
  const lastDay = addDays(today, horizonDays);

  const initialAct = acts.find((act) => act.id === preselect.actId)?.id ?? null;
  const initialWeek = (() => {
    if (!initialAct || !preselect.at) return today;
    const day = localDate(new Date(preselect.at), timezone);
    return day > today && day <= lastDay ? day : today;
  })();

  const [actId, setActId] = useState<string | null>(initialAct);
  const [weekStart, setWeekStart] = useState(initialWeek);
  const [response, setResponse] = useState<{ key: string; result: SlotsState } | null>(null);
  const [picked, setSelected] = useState<string | null>(initialAct ? (preselect.at ?? null) : null);

  const days = Math.max(1, Math.min(WEEK_DAYS, daysBetween(weekStart, lastDay) + 1));
  const weekEnd = addDays(weekStart, days - 1);
  const requestKey = actId ? `${actId}|${weekStart}|${days}` : null;

  useEffect(() => {
    if (!actId || !requestKey) return;
    let cancelled = false;
    void fetchFreeSlots(doctor.doctorId, actId, weekStart, days).then((result) => {
      if (cancelled) return;
      setResponse({
        key: requestKey,
        result: result.ok
          ? { kind: "loaded", slots: result.value }
          : {
              kind: "error",
              message:
                result.status === 429
                  ? "Too many requests. Wait a moment and try again."
                  : "The free times could not be loaded. Try again later or call the practice.",
            },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [doctor.doctorId, actId, weekStart, days, requestKey]);

  // The answer for the current reason and week; anything else is loading.
  const state: SlotsState = !requestKey
    ? { kind: "idle" }
    : response?.key === requestKey
      ? response.result
      : { kind: "loading" };

  // A picked (or pre-selected) time this week that is not free (any more) is dropped.
  const pickedDay = picked ? localDate(new Date(picked), timezone) : null;
  const selected =
    picked &&
    state.kind === "loaded" &&
    !state.slots.includes(picked) &&
    pickedDay! >= weekStart &&
    pickedDay! <= weekEnd
      ? null
      : picked;

  const act = acts.find((entry) => entry.id === actId) ?? null;
  const choiceHref = act && selected ? bookHref({ slug: doctor.slug, actId: act.id, at: selected }) : null;
  const grouped = state.kind === "loaded" ? slotsByDay(state.slots, timezone) : new Map();

  return (
    <section aria-labelledby="booking-heading" className="unified-card p-8 space-y-6">
      <h2 id="booking-heading" className="text-2xl font-semibold text-gray-900 dark:text-white">
        Book an appointment
      </h2>

      <fieldset className="space-y-2">
        <legend className="font-medium text-gray-900 dark:text-white mb-2">Reason for the visit</legend>
        {acts.map((entry) => (
          <label key={entry.id} className="flex items-center gap-3 text-gray-800 dark:text-gray-200">
            <input
              type="radio"
              name="booking-reason"
              value={entry.id}
              checked={actId === entry.id}
              onChange={() => {
                setActId(entry.id);
                setSelected(null);
              }}
            />
            <span>
              {entry.name}{" "}
              <span className="text-gray-500 dark:text-gray-400">
                ({minutesLabel(entry.durationMinutes)}, price {formatPrice(entry.price)})
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      {act && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Times are in the practice&apos;s time zone: {zoneLabel(timezone)}.
          </p>
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              className={outlineLink}
              disabled={weekStart <= today}
              onClick={() => setWeekStart(weekStart <= today ? today : maxDate(today, addDays(weekStart, -WEEK_DAYS)))}
            >
              Previous week
            </button>
            <p className="font-medium text-gray-900 dark:text-white" aria-live="polite">
              {formatDay(weekStart)} to {formatDay(weekEnd)}
            </p>
            <button
              type="button"
              className={outlineLink}
              disabled={addDays(weekStart, WEEK_DAYS) > lastDay}
              onClick={() => setWeekStart(addDays(weekStart, WEEK_DAYS))}
            >
              Next week
            </button>
          </div>

          {state.kind === "loading" && <p>Loading the free times...</p>}
          {state.kind === "error" && (
            <p role="alert" className="text-error-600 dark:text-error-400">
              {state.message}
            </p>
          )}
          {state.kind === "loaded" && grouped.size === 0 && (
            <p>No free time this week. Try the next week, or call the practice.</p>
          )}
          {state.kind === "loaded" &&
            [...grouped.entries()].map(([day, times]: [string, string[]]) => (
              <div key={day} className="space-y-2">
                <h3 className="font-medium text-gray-800 dark:text-gray-200">{formatDay(day)}</h3>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`Free times on ${formatDay(day)}`}>
                  {times.map((time) => (
                    <button
                      key={time}
                      type="button"
                      className={`${chip} ${selected === time ? chipSelected : ""}`}
                      aria-pressed={selected === time}
                      onClick={() => setSelected(time)}
                    >
                      {formatTime(time, timezone)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}

      {act && selected && choiceHref && (
        <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4 space-y-3">
          <p className="text-gray-900 dark:text-white">
            You picked <strong>{formatDateTime(selected, timezone)}</strong> for {act.name}.
          </p>
          {hasSession ? (
            <Link href={choiceHref} className={linkButton}>
              Continue to book
            </Link>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Log in or create an account to book this time. You come back to this choice
                afterwards.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href={loginHref(choiceHref)} className={linkButton}>
                  Log in to book
                </Link>
                <Link href={signUpHref(choiceHref)} className={outlineLink}>
                  Create an account
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

const maxDate = (a: string, b: string) => (a > b ? a : b);

export default BookingSection;
