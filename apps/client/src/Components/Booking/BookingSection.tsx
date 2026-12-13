"use client";
import { useEffect, useId, useMemo, useState } from "react";

import { Card, RadioGroupField, type SlotDay, SlotPicker } from "@nizar-repo/ui";

import { useAuthStatus } from "hooks/useAuthStatus";
import {
  addDays,
  bookHref,
  BookingInfo,
  dayParts,
  daysBetween,
  formatDateTime,
  formatPrice,
  formatShortDay,
  formatTime,
  localDate,
  minutesLabel,
  slotsByDay,
  WEEK_DAYS,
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
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; slots: string[] };

export const SLOTS_FAILED = "The free times could not be loaded. Try again later or call the practice.";
export const SLOTS_TOO_MANY = "Too many requests. Wait a moment and try again.";

const maxDate = (a: string, b: string) => (a > b ? a : b);

/**
 * "Book an appointment" on a dentist's page (board f03-03): pick a reason (a
 * bookable act with its duration and price; the first is picked at first),
 * browse a week at a time within the practice's horizon, pick one of the
 * days that has a free time, then one of its times (in the practice's time
 * zone, named). A signed-out visitor gets this far and is then sent to sign
 * in or create an account, with the choice carried in the address; a
 * signed-in account goes on to the confirmation step (/book).
 */
const BookingSection = ({ doctor, info, preselect = {}, now }: Props) => {
  const titleId = useId();
  const hasSession = useAuthStatus();
  const { timezone, horizonDays, acts } = info;
  const today = useMemo(() => localDate(now ?? new Date(), timezone), [now, timezone]);
  const lastDay = addDays(today, horizonDays);

  const preselected = acts.find((act) => act.id === preselect.actId)?.id ?? null;
  // The day of a time carried in the address, when it is within the horizon.
  const preselectedDay = (() => {
    if (!preselected || !preselect.at) return null;
    const day = localDate(new Date(preselect.at), timezone);
    return day >= today && day <= lastDay ? day : null;
  })();

  const [actId, setActId] = useState<string | null>(preselected ?? acts[0]?.id ?? null);
  const [weekStart, setWeekStart] = useState(preselectedDay ?? today);
  const [day, setDay] = useState<string | null>(preselectedDay);
  const [time, setTime] = useState<string | null>(preselectedDay ? (preselect.at ?? null) : null);
  const [response, setResponse] = useState<{ key: string; result: SlotsState } | null>(null);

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
          : { kind: "error", message: result.status === 429 ? SLOTS_TOO_MANY : SLOTS_FAILED },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [doctor.doctorId, actId, weekStart, days, requestKey]);

  // The answer for the current reason and week; anything else is loading.
  const state: SlotsState = response?.key === requestKey ? response.result : { kind: "loading" };

  const act = acts.find((entry) => entry.id === actId) ?? null;
  const grouped = state.kind === "loaded" ? slotsByDay(state.slots, timezone) : new Map<string, string[]>();
  const week: SlotDay[] = Array.from({ length: days }, (_, index) => {
    const date = addDays(weekStart, index);
    const { weekday, day: dayNumber } = dayParts(date);
    return {
      key: date,
      weekday,
      dayNumber,
      label: formatShortDay(date),
      today: date === today,
      times: (grouped.get(date) ?? []).map((slot) => ({
        value: slot,
        label: formatTime(slot, timezone),
        longLabel: formatDateTime(slot, timezone),
      })),
    };
  });

  const moveWeek = (start: string) => {
    setWeekStart(start);
    setDay(null);
    setTime(null);
  };
  const choice = (at: string) => bookHref({ slug: doctor.slug, actId: act?.id ?? "", at });

  return (
    <Card as="section" aria-labelledby={titleId} className="flex flex-col gap-5">
      <h2 id={titleId} className="text-card-title m-0">
        Book an appointment
      </h2>
      <RadioGroupField
        legend="Reason for the visit"
        layout="cards"
        value={actId}
        onChange={(id) => {
          setActId(id);
          setDay(null);
          setTime(null);
        }}
        options={acts.map((entry) => ({
          value: entry.id,
          label: entry.name,
          detail: `(${minutesLabel(entry.durationMinutes)}, price ${formatPrice(entry.price)})`,
        }))}
      />
      {act && (
        <SlotPicker
          days={week}
          range={`${formatShortDay(weekStart)} to ${formatShortDay(weekEnd)}`}
          timeZone={timezone}
          canGoPrevious={weekStart > today}
          canGoNext={addDays(weekStart, WEEK_DAYS) <= lastDay}
          onPreviousWeek={() => moveWeek(maxDate(today, addDays(weekStart, -WEEK_DAYS)))}
          onNextWeek={() => moveWeek(addDays(weekStart, WEEK_DAYS))}
          status={state.kind === "loaded" ? "ready" : state.kind}
          errorMessage={state.kind === "error" ? state.message : undefined}
          day={day}
          onDayChange={setDay}
          time={time}
          onTimeChange={setTime}
          reason={act.name}
          signedOut={!hasSession}
          hrefs={{
            continue: choice,
            signIn: (at) => loginHref(choice(at)),
            signUp: (at) => signUpHref(choice(at)),
          }}
        />
      )}
    </Card>
  );
};

export default BookingSection;
