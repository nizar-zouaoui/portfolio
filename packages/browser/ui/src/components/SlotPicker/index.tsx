"use client";

import React, { useId, useState } from "react";

import type { BookingTime } from "../BookingCard";
import Button from "../Button";
import ButtonLink from "../Button/ButtonLink";
import Chip from "../Chip";
import EmptyState from "../EmptyState";
import Icon from "../Icon";
import { useLinkComponent } from "../links";
import { LoaderInline } from "../Loader";
import Notice from "../Notice";
import { cx } from "../../utils/classNames";

export type SlotTime = BookingTime;

/** A day of the week shown by the picker. */
export type SlotDay = {
  /** A stable key: the date, "2026-12-17". */
  key: string;
  /** The short weekday: "Thu". */
  weekday: string;
  /** The day of the month: "17". */
  dayNumber: string | number;
  /** The short date: "Thu 17 Dec" (the panel's heading and the button's name). */
  label: string;
  /** Today: the button says "Today". */
  today?: boolean;
  /** The day's times; only the free ones (not `taken`) count. */
  times: readonly SlotTime[];
};

export type SlotPickerLabels = {
  section: string;
  previousWeek: React.ReactNode;
  nextWeek: React.ReactNode;
  zone: (timeZone: string) => React.ReactNode;
  days: string;
  today: React.ReactNode;
  todayWord: string;
  /** "10 free" on a day button. */
  dayCount: (count: number) => React.ReactNode;
  /** "10 free times" ("1 free time"). */
  freeTimes: (count: number) => string;
  hint: React.ReactNode;
  loading: React.ReactNode;
  empty: React.ReactNode;
  error: React.ReactNode;
  pickADay: React.ReactNode;
  pickATime: React.ReactNode;
  /** The pick: "for Check-up and cleaning." follows the time in bold. */
  picked: (time: string, reason?: string) => React.ReactNode;
  signedOut: React.ReactNode;
  continue: React.ReactNode;
  signIn: React.ReactNode;
  signUp: React.ReactNode;
};

export const SLOT_PICKER_LABELS: SlotPickerLabels = {
  section: "Free times",
  previousWeek: "Previous week",
  nextWeek: "Next week",
  zone: (timeZone) => `Times are in the practice's time zone: ${timeZone}.`,
  days: "Days with a free time",
  today: "Today",
  todayWord: "today",
  dayCount: (count) => `${count} free`,
  freeTimes: (count) => (count === 1 ? "1 free time" : `${count} free times`),
  hint: "Pick a day to see its free times.",
  loading: "Loading the free times...",
  empty: "No free time this week. Try the next week, or call the practice.",
  error: "The free times could not be loaded. Try again later or call the practice.",
  pickADay: "Pick a day, then a time.",
  pickATime: "Pick a time to continue.",
  picked: (time, reason) => (
    <>
      You picked <strong>{time}</strong>
      {reason ? ` for ${reason}.` : "."}
    </>
  ),
  signedOut: "Sign in or create an account to book this time. You come back to this choice afterwards.",
  continue: "Continue to book",
  signIn: "Sign in to book",
  signUp: "Create an account",
};

/** The free times of a day (those not taken). */
export const freeCount = (day: SlotDay) => day.times.filter((time) => !time.taken).length;

/* ------------------------------------------------------------------ parts */

/** The block (`section.dn-slots`, "Free times"). */
export const SlotsFrame = ({ label = SLOT_PICKER_LABELS.section, className, ...rest }: React.HTMLAttributes<HTMLElement> & { label?: string }) => (
  <section className={cx("dn-slots", className)} aria-label={label} {...rest} />
);

/** The week bar: "Previous week", the range (a polite live region), "Next week". */
export const SlotWeekBar = ({
  range,
  onPrevious,
  onNext,
  canGoPrevious = true,
  canGoNext = true,
  labels = SLOT_PICKER_LABELS,
}: {
  /** "Tue 15 Dec to Mon 21 Dec". */
  range: React.ReactNode;
  onPrevious?: () => void;
  onNext?: () => void;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
  labels?: Pick<SlotPickerLabels, "previousWeek" | "nextWeek">;
}) => (
  <div className="dn-slots__bar">
    <Button type="button" variant="secondary" size="sm" icon="chevron-left" disabled={!canGoPrevious} onClick={onPrevious}>
      {labels.previousWeek}
    </Button>
    <h3 className="dn-slots__range" aria-live="polite">
      {range}
    </h3>
    <Button
      type="button"
      variant="secondary"
      size="sm"
      rightIcon={<Icon name="chevron-right" />}
      disabled={!canGoNext}
      onClick={onNext}
    >
      {labels.nextWeek}
    </Button>
  </div>
);

/** The time zone line. */
export const SlotZone = ({ timeZone, labels = SLOT_PICKER_LABELS }: { timeZone: string; labels?: Pick<SlotPickerLabels, "zone"> }) => (
  <p className="dn-slots__zone">
    <Icon name="clock" />
    <span>{labels.zone(timeZone)}</span>
  </p>
);

/** A day's square toggle button (`dn-slots__day`): weekday or "Today", the day, "10 free". */
export const SlotDayButton = ({
  day,
  selected = false,
  onSelect,
  labels = SLOT_PICKER_LABELS,
  className,
}: {
  day: SlotDay;
  selected?: boolean;
  onSelect?: () => void;
  labels?: Pick<SlotPickerLabels, "today" | "todayWord" | "dayCount" | "freeTimes">;
  className?: string;
}) => {
  const count = freeCount(day);
  const name = [day.label, day.today ? labels.todayWord : null, labels.freeTimes(count)].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      className={cx("dn-slots__day", className)}
      aria-pressed={selected}
      aria-label={name}
      onClick={onSelect}
    >
      <span className={cx("dn-slots__weekday", day.today && "dn-slots__today")}>{day.today ? labels.today : day.weekday}</span>
      <span className="dn-slots__daynum">{day.dayNumber}</span>
      <span className="dn-slots__count">{labels.dayCount(count)}</span>
    </button>
  );
};

/** The days with a free time (`dn-slots__days`, a group); a day without one is left out. */
export const SlotDays = ({
  days,
  selected,
  onSelect,
  labels = SLOT_PICKER_LABELS,
}: {
  days: readonly SlotDay[];
  selected?: string | null;
  onSelect?: (key: string) => void;
  labels?: Pick<SlotPickerLabels, "days" | "today" | "todayWord" | "dayCount" | "freeTimes">;
}) => (
  <div className="dn-slots__days" role="group" aria-label={labels.days}>
    {days
      .filter((day) => freeCount(day) > 0)
      .map((day) => (
        <SlotDayButton
          key={day.key}
          day={day}
          selected={day.key === selected}
          onSelect={() => onSelect?.(day.key)}
          labels={labels}
        />
      ))}
  </div>
);

/** A row of time chips (`dn-slots__times`); also used alone ("Free times that day:"). */
export const SlotTimes = ({
  times,
  picked,
  onPick,
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  times: readonly SlotTime[];
  picked?: string | null;
  onPick?: (value: string) => void;
}) => (
  <div className={cx("dn-slots__times", className)} {...rest}>
    {times.map((time) => (
      <Chip
        key={time.value}
        selected={time.value === picked && !time.taken}
        disabled={time.taken || undefined}
        onClick={() => onPick?.(time.value)}
      >
        {time.label}
      </Chip>
    ))}
  </div>
);

/**
 * The picked day's times (`dn-slots__panel`, a group named by its date and a
 * polite live region), or the hint before a day is picked.
 */
export const SlotPanel = ({
  day,
  picked,
  onPick,
  labels = SLOT_PICKER_LABELS,
}: {
  day?: SlotDay;
  picked?: string | null;
  onPick?: (value: string) => void;
  labels?: Pick<SlotPickerLabels, "hint" | "freeTimes">;
}) => {
  const dateId = useId();
  if (!day)
    return (
      <div className="dn-slots__panel" aria-live="polite">
        <p className="dn-slots__hint">{labels.hint}</p>
      </div>
    );
  return (
    <div className="dn-slots__panel" role="group" aria-labelledby={dateId} aria-live="polite">
      <h4 className="dn-slots__date" id={dateId}>
        <span>{day.label}</span>
        <span>{labels.freeTimes(freeCount(day))}</span>
      </h4>
      <SlotTimes times={day.times} picked={picked} onPick={onPick} />
    </div>
  );
};

/** The slot that takes the days' and times' place: loading, an empty week, a failure. */
export const SlotState = ({ children }: { children: React.ReactNode }) => <div className="dn-slots__state">{children}</div>;

export type SlotPickerHrefs = {
  /** "Continue to book": the booking page for the picked time. */
  continue: (value: string) => string;
  /** Signed out: "Sign in to book", carrying the choice in `?next=`. */
  signIn?: (value: string) => string;
  /** Signed out: "Create an account", carrying the choice. */
  signUp?: (value: string) => string;
};

/** The footer: the pick in words (a polite live region) and the way on. */
export const SlotFooter = ({
  picked,
  reason,
  signedOut = false,
  hrefs,
  dayOpen = false,
  labels = SLOT_PICKER_LABELS,
}: {
  /** The picked time, if any. */
  picked?: SlotTime;
  reason?: string;
  signedOut?: boolean;
  hrefs: SlotPickerHrefs;
  /** A day is open (the summary asks for a time, not a day). */
  dayOpen?: boolean;
  labels?: Pick<
    SlotPickerLabels,
    "pickADay" | "pickATime" | "picked" | "signedOut" | "continue" | "signIn" | "signUp"
  >;
}) => {
  const Link = useLinkComponent();
  const signInHref = picked && hrefs.signIn ? hrefs.signIn(picked.value) : undefined;
  const signUpHref = picked && hrefs.signUp ? hrefs.signUp(picked.value) : undefined;
  return (
    <div className="dn-slots__footer">
      <p className="dn-slots__summary" aria-live="polite">
        {picked ? (
          <>
            {labels.picked(picked.longLabel ?? picked.label, reason)}
            {signedOut && <> {labels.signedOut}</>}
          </>
        ) : dayOpen ? (
          labels.pickATime
        ) : (
          labels.pickADay
        )}
      </p>
      <div className="dn-slots__actions">
        {!picked ? (
          <Button type="button" disabled>
            {labels.continue}
          </Button>
        ) : signedOut ? (
          <>
            {signUpHref !== undefined && (
              <ButtonLink as={Link} href={signUpHref} variant="secondary">
                {labels.signUp}
              </ButtonLink>
            )}
            {signInHref !== undefined && (
              <ButtonLink as={Link} href={signInHref}>
                {labels.signIn}
              </ButtonLink>
            )}
          </>
        ) : (
          <ButtonLink as={Link} href={hrefs.continue(picked.value)}>
            {labels.continue}
          </ButtonLink>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- the picker */

export type SlotPickerProps = {
  /** The days of the week shown, with their times; a day without a free time is left out. */
  days: readonly SlotDay[];
  /** "Tue 15 Dec to Mon 21 Dec". */
  range: React.ReactNode;
  /** The practice's time zone: "Africa/Tunis". */
  timeZone: string;
  onPreviousWeek?: () => void;
  onNextWeek?: () => void;
  /** False on the first week. */
  canGoPrevious?: boolean;
  /** False on the last bookable week. */
  canGoNext?: boolean;
  /** ready (default), loading, or error (the failure Notice alone). */
  status?: "ready" | "loading" | "error";
  /** The failure's sentence (429: "Too many requests. Wait a moment and try again."). */
  errorMessage?: React.ReactNode;
  /** The open day's key, held by the caller; or the picker's own from `defaultDay`. */
  day?: string | null;
  defaultDay?: string | null;
  onDayChange?: (key: string | null) => void;
  /** The picked time's value, held by the caller; or the picker's own from `defaultTime`. */
  time?: string | null;
  /**
   * Opens with this time picked and its day open (`?at=`); a time that is
   * no longer free is dropped, and `defaultDay` stays open.
   */
  defaultTime?: string | null;
  onTimeChange?: (value: string | null) => void;
  /** The reason for the visit, for the summary: "Check-up and cleaning". */
  reason?: string;
  signedOut?: boolean;
  hrefs: SlotPickerHrefs;
  labels?: Partial<SlotPickerLabels>;
  className?: string;
};

const findTimeDay = (days: readonly SlotDay[], value: string | null | undefined) =>
  value ? days.find((day) => day.times.some((time) => time.value === value && !time.taken)) : undefined;

/**
 * The free times of a dentist (`dn-slots`): the week bar, the time zone,
 * one square button per day of the week that has a free time; picking a day
 * shows its times as chips, picking another day swaps them and drops a
 * picked time; then the summary and the way on.
 */
const SlotPicker = ({
  days,
  range,
  timeZone,
  onPreviousWeek,
  onNextWeek,
  canGoPrevious = true,
  canGoNext = true,
  status = "ready",
  errorMessage,
  day: dayProp,
  defaultDay = null,
  onDayChange,
  time: timeProp,
  defaultTime = null,
  onTimeChange,
  reason,
  signedOut = false,
  hrefs,
  labels: given,
  className,
}: SlotPickerProps) => {
  const labels = { ...SLOT_PICKER_LABELS, ...given };
  const [ownDay, setOwnDay] = useState<string | null>(() => findTimeDay(days, defaultTime)?.key ?? defaultDay);
  const [ownTime, setOwnTime] = useState<string | null>(() => (findTimeDay(days, defaultTime) ? defaultTime : null));
  const dayKey = dayProp !== undefined ? dayProp : ownDay;
  const timeValue = timeProp !== undefined ? timeProp : ownTime;

  const setTime = (value: string | null) => {
    if (timeProp === undefined) setOwnTime(value);
    onTimeChange?.(value);
  };
  const setDay = (key: string | null) => {
    if (key === dayKey) return;
    if (dayProp === undefined) setOwnDay(key);
    onDayChange?.(key);
    // Another day: its times replace the others, and a picked time goes.
    if (timeValue !== null) setTime(null);
  };

  const openDay = days.find((day) => day.key === dayKey && freeCount(day) > 0);
  const picked = openDay?.times.find((time) => time.value === timeValue && !time.taken);
  const hasFree = days.some((day) => freeCount(day) > 0);

  if (status === "error")
    return (
      <SlotsFrame label={labels.section} className={className}>
        <SlotState>
          <Notice tone="error" role="alert" title={errorMessage ?? labels.error} />
        </SlotState>
      </SlotsFrame>
    );

  return (
    <SlotsFrame label={labels.section} className={className}>
      <SlotWeekBar
        range={range}
        onPrevious={onPreviousWeek}
        onNext={onNextWeek}
        canGoPrevious={canGoPrevious}
        canGoNext={canGoNext}
        labels={labels}
      />
      <SlotZone timeZone={timeZone} labels={labels} />
      {status === "loading" ? (
        <SlotState>
          <LoaderInline>{labels.loading}</LoaderInline>
        </SlotState>
      ) : !hasFree ? (
        <SlotState>
          <EmptyState compact icon="calendar">
            {labels.empty}
          </EmptyState>
        </SlotState>
      ) : (
        <>
          <SlotDays days={days} selected={openDay?.key ?? null} onSelect={setDay} labels={labels} />
          <SlotPanel
            day={openDay}
            picked={picked?.value ?? null}
            onPick={(value) => setTime(value === picked?.value ? null : value)}
            labels={labels}
          />
        </>
      )}
      <SlotFooter
        picked={status === "ready" ? picked : undefined}
        reason={reason}
        signedOut={signedOut}
        hrefs={hrefs}
        dayOpen={status === "ready" && openDay !== undefined}
        labels={labels}
      />
    </SlotsFrame>
  );
};

export default SlotPicker;
