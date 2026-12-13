// The Calendar gallery: the instances of docs/design/previews/Calendar.html
// drawn with the parts the Calendar page uses (../CalendarParts), compared by
// the ui package's harness (see gallery.test.tsx next to it).
import React from "react";

import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { Button, ButtonLink, Notice } from "@nizar-repo/ui";
import type { Gallery } from "@nizar-repo/ui/src/gallery/types";

import {
  CalendarAgenda,
  CalendarAgendaClosed,
  CalendarAgendaHead,
  CalendarAgendaItem,
  CalendarBand,
  CalendarBone,
  CalendarCard,
  CalendarClosed,
  CalendarClosedLabel,
  CalendarDay,
  CalendarEmpty,
  CalendarEvent,
  CalendarFooter,
  CalendarFree,
  CalendarGrid,
  CalendarLegend,
  CalendarLoading,
  CalendarNow,
  CalendarSlot,
  CalendarStrip,
  CalendarStripDay,
  CalendarSwitchRow,
  CalendarToolbar,
  DayHead,
} from "../CalendarParts";
import { CalendarView } from "../calendarTime";

const noop = () => {};

const { BOOKED, COMPLETED, NO_SHOW, CANCELLED } = APPOINTMENT_STATUS;
const WORD: Record<APPOINTMENT_STATUS, string> = {
  [BOOKED]: "Booked",
  [COMPLETED]: "Completed",
  [NO_SHOW]: "No-show",
  [CANCELLED]: "Cancelled",
};
const WD: Record<number, string> = { 14: "Mon", 15: "Tue", 16: "Wed", 17: "Thu", 18: "Fri", 19: "Sat", 20: "Sun" };
const LONG: Record<number, string> = {
  14: "Monday",
  15: "Tuesday",
  16: "Wednesday",
  17: "Thursday",
  18: "Friday",
  19: "Saturday",
  20: "Sunday",
};
const TODAY = 15;

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const clock = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

type Appt = {
  day: number;
  from: string;
  mins: number;
  name: string;
  act: string;
  status: APPOINTMENT_STATUS;
  online?: boolean;
  selected?: boolean;
  lane?: [number, number];
  className?: string;
};
const A = (
  day: number,
  from: string,
  mins: number,
  name: string,
  act: string,
  status: APPOINTMENT_STATUS,
  extra: Partial<Appt> = {},
): Appt => ({ day, from, mins, name, act, status, ...extra });

const labelOf = (a: Appt) =>
  `${WD[a.day]} ${a.day} Dec, ${a.from} to ${clock(minutes(a.from) + a.mins)}, ${a.name}, ${a.act}, ${WORD[a.status]}${a.online ? ", booked online" : ""}`;

/** A block on a grid whose first hour is `hour0`. */
const event = (a: Appt, hour0: number, kind: "grid" | "wide" | "inline" = "grid") => (
  <CalendarEvent
    key={`${a.day}-${a.from}-${a.name}`}
    kind={kind}
    status={a.status}
    start={(minutes(a.from) - hour0 * 60) / 30}
    length={a.mins / 30}
    lane={a.lane?.[0]}
    lanes={a.lane?.[1]}
    short={a.mins <= 30}
    from={a.from}
    to={clock(minutes(a.from) + a.mins)}
    name={a.name}
    act={a.act}
    online={a.online}
    selected={a.selected}
    label={labelOf(a)}
    className={a.className}
  />
);

const toolbar = (view: CalendarView, range: string, phone = false, showCancelled = true) => (
  <CalendarToolbar
    view={view}
    range={range}
    rangeId="cal-range"
    phone={phone}
    showCancelled={showCancelled}
    onToday={noop}
    onPrevious={noop}
    onNext={noop}
    onView={noop}
    onShowCancelled={noop}
  />
);

const weekHeads = (days: number[]): DayHead[] =>
  days.map((d) => ({ key: String(d), weekday: WD[d], date: String(d), past: d < TODAY, today: d === TODAY }));
const demoHeads = (words: string[]): DayHead[] => words.map((word) => ({ key: word, weekday: word }));
const WEEK = [14, 15, 16, 17, 18, 19, 20];
const dayLabel = (d: number, today = true) => `${LONG[d]} ${d} December${today && d === TODAY ? " (today)" : ""}`;

/* ---- 0 and 11: the week (light 08:00 to 18:00, dark 09:00 to 13:00) */

const WEEK_APPTS: Appt[] = [
  A(14, "09:00", 60, "Youssef Khelifi", "Filling", COMPLETED),
  A(14, "10:30", 30, "Ines Gharbi", "Check-up and cleaning", COMPLETED),
  A(14, "11:30", 30, "Mehdi Ben Ali", "Check-up and cleaning", NO_SHOW),
  A(14, "14:00", 90, "Nour Hamdi", "Root canal treatment", COMPLETED),
  A(14, "15:30", 30, "Rania Bouazizi", "Check-up and cleaning", CANCELLED),
  A(15, "09:00", 30, "Leila Trabelsi", "Check-up and cleaning", BOOKED),
  A(15, "10:00", 60, "Sonia Jebali", "Filling", COMPLETED),
  A(15, "11:00", 60, "Mohamed Amine Ben Abdelkader El Ouaer", "Teeth whitening", BOOKED),
  A(15, "12:30", 30, "Unknown patient", "No act", BOOKED, { online: true }),
  A(15, "15:00", 30, "Nadia Ferchichi", "Check-up and cleaning", BOOKED, { online: true }),
  A(16, "09:00", 30, "Salma Dridi", "Check-up and cleaning", BOOKED, { online: true }),
  A(16, "10:00", 90, "Karim Mansour", "Root canal treatment", BOOKED, { lane: [0, 2] }),
  A(16, "10:00", 30, "Omar Zouari", "Check-up and cleaning", BOOKED, { online: true, lane: [1, 2] }),
  A(16, "14:00", 60, "Leila Trabelsi", "Filling", BOOKED, { selected: true }),
  A(16, "16:00", 30, "Youssef Khelifi", "Check-up and cleaning", CANCELLED),
  A(17, "09:00", 30, "Nadia Ferchichi", "Check-up and cleaning", BOOKED, { online: true }),
  A(17, "11:30", 60, "Sonia Jebali", "Teeth whitening", BOOKED),
  A(17, "14:00", 90, "Ines Gharbi", "Root canal treatment", BOOKED),
  A(18, "09:30", 30, "Nour Hamdi", "Check-up and cleaning", BOOKED),
  A(18, "10:00", 60, "Rania Bouazizi", "Filling", BOOKED),
  A(18, "15:00", 60, "Youssef Khelifi", "Teeth whitening", BOOKED),
  A(19, "09:00", 90, "Mehdi Ben Ali", "Root canal treatment", BOOKED),
  A(19, "11:00", 30, "Karim Mansour", "Check-up and cleaning", BOOKED),
];

const LIGHT_CLOSED: Record<number, [number, number][]> = {
  14: [[0, 2], [10, 2], [18, 2]],
  15: [[0, 2], [10, 2], [18, 2]],
  16: [[0, 2], [10, 2], [18, 2]],
  17: [[0, 2], [10, 2], [18, 2]],
  18: [[0, 2], [10, 2], [18, 2]],
  19: [[0, 2], [10, 10]],
  20: [[0, 20]],
};

const closedOf = (ranges: [number, number][] = []) =>
  ranges.map(([start, length]) => <CalendarClosed key={start} start={start} length={length} />);

const weekGrid = ({
  label,
  hour0,
  hours,
  appts,
  closed,
  nowAt,
  slot,
}: {
  label: string;
  hour0: number;
  hours: number;
  appts: Appt[];
  closed: Record<number, [number, number][]>;
  nowAt: number;
  slot?: React.ReactNode;
}) => (
  <CalendarGrid label={label} hours={hours} firstHour={hour0} heads={weekHeads(WEEK)} nowAt={nowAt} nowLabel="11:20">
    {WEEK.map((d) => (
      <CalendarDay key={d} label={dayLabel(d)}>
        {closedOf(closed[d])}
        {d === 20 && <CalendarClosedLabel>Closed</CalendarClosedLabel>}
        {d === 17 && slot}
        {appts.filter((a) => a.day === d).map((a) => event(a, hour0))}
        {d === TODAY && <CalendarNow at={nowAt} />}
      </CalendarDay>
    ))}
  </CalendarGrid>
);

const weekView = (
  <CalendarCard labelledBy="cal-range">
    {toolbar("week", "Mon 14 Dec to Sun 20 Dec")}
    <CalendarLegend />
    {weekGrid({
      label: "Week of Mon 14 Dec to Sun 20 Dec",
      hour0: 8,
      hours: 10,
      appts: WEEK_APPTS,
      closed: LIGHT_CLOSED,
      nowAt: 20 / 3,
      slot: (
        <CalendarSlot
          start={5}
          time="10:30"
          label="New appointment, Thursday 17 December at 10:30"
          className="is-hover"
          tooltipClassName="is-open"
        />
      ),
    })}
    <CalendarFooter />
  </CalendarCard>
);

const DARK_APPTS = WEEK_APPTS.filter((a) => minutes(a.from) >= 9 * 60 && minutes(a.from) + a.mins <= 13 * 60).map(
  (a) => ({ ...a, selected: false }),
);
const darkWeek = (
  <CalendarCard labelledBy="cal-range">
    {toolbar("week", "Mon 14 Dec to Sun 20 Dec")}
    <CalendarLegend />
    {weekGrid({
      label: "Week of Mon 14 Dec to Sun 20 Dec, dark",
      hour0: 9,
      hours: 4,
      appts: DARK_APPTS,
      closed: { 20: [[0, 8]] },
      nowAt: 14 / 3,
    })}
    <CalendarFooter />
  </CalendarCard>
);

/* ---- 1, 2, 5, 6: demo grids (status columns, empty time, block states, cases) */

const demo = (title: string, hours: number, hour0: number | null, columns: [string, string, React.ReactNode][]) => (
  <CalendarCard label={title}>
    <CalendarGrid label={title} hours={hours} firstHour={hour0} heads={demoHeads(columns.map(([head]) => head))} colMin="96px">
      {columns.map(([head, label, content]) => (
        <CalendarDay key={head} label={label}>
          {content}
        </CalendarDay>
      ))}
    </CalendarGrid>
  </CalendarCard>
);

const sizesOf = (status: APPOINTMENT_STATUS) => [
  A(16, "09:00", 30, "Leila Trabelsi", "Check-up and cleaning", status),
  A(16, "09:30", 60, "Sonia Jebali", "Filling", status),
  A(16, "10:30", 90, "Karim Mansour", "Root canal treatment", status),
];
const sizes = demo(
  "Block sizes and statuses",
  3,
  9,
  [BOOKED, COMPLETED, NO_SHOW, CANCELLED].map((status) => [
    WORD[status],
    `${WORD[status]} examples`,
    sizesOf(status).map((a) => event(a, 9)),
  ]),
);

const emptyTime = demo("Empty time", 1.5, 10, [
  [
    "Free, hover",
    "Thursday 17 December",
    <CalendarSlot
      start={1}
      time="10:30"
      label="New appointment, Thursday 17 December at 10:30"
      tooltip="top"
      className="is-hover"
      tooltipClassName="is-open"
    />,
  ],
  [
    "Free, focus",
    "Thursday 17 December",
    <CalendarSlot
      start={2}
      time="11:00"
      label="New appointment, Thursday 17 December at 11:00"
      tooltip={false}
      className="is-focus"
    />,
  ],
  ["Past: no slot", "Monday 14 December", null],
  ["Closed: no slot", "Sunday 20 December", <CalendarClosed start={0} length={3} />],
]);

const KARIM = A(16, "10:00", 60, "Karim Mansour", "Root canal treatment", BOOKED);
const blockStates = demo("Block states", 1, 10, [
  ["Hover", "Hover", event({ ...KARIM, className: "is-hover" }, 10)],
  ["Focus", "Focus", event({ ...KARIM, className: "is-focus" }, 10)],
  ["Selected", "Selected", event({ ...KARIM, selected: true }, 10)],
]);

const cases = demo("Online booking, fallbacks, two at the same time", 1, 10, [
  ["Booked online", "Booked online", event(A(16, "10:00", 60, "Omar Zouari", "Check-up and cleaning", BOOKED, { online: true }), 10)],
  ["No patient, no act", "Fallbacks", event(A(16, "10:00", 60, "Unknown patient", "No act", BOOKED, { online: true }), 10)],
  [
    "Same time",
    "Same time",
    <>
      {event(A(16, "10:00", 60, "Karim Mansour", "Root canal treatment", BOOKED, { lane: [0, 2] }), 10)}
      {event(A(16, "10:00", 30, "Omar Zouari", "Check-up and cleaning", BOOKED, { lane: [1, 2] }), 10)}
    </>,
  ],
]);

/* ---- 3: the day view */

const DAY_APPTS = WEEK_APPTS.filter((a) => a.day === TODAY && a.from < "15:00");
const dayView = (
  <CalendarCard labelledBy="cal-range">
    {toolbar("day", "Tuesday 15 December")}
    <CalendarGrid label="Tuesday 15 December" hours={5} firstHour={8} heads={weekHeads([TODAY])} nowAt={20 / 3} nowLabel="11:20">
      <CalendarDay label="Tuesday 15 December">
        <CalendarClosed start={0} length={2} />
        <CalendarSlot start={8} time="12:00" label="New appointment, Tuesday 15 December at 12:00" wide className="is-hover" />
        {DAY_APPTS.map((a) => event(a, 8, "wide"))}
        <CalendarNow at={20 / 3} />
      </CalendarDay>
    </CalendarGrid>
    <CalendarFooter />
  </CalendarCard>
);

/* ---- 4: the phone */

const strip = (
  <CalendarStrip>
    {WEEK.map((d) => {
      const n = { 14: 4, 15: 5, 16: 4, 17: 3, 18: 3, 19: 2, 20: 0 }[d] ?? 0;
      const closed = d === 20;
      return (
        <CalendarStripDay
          key={d}
          weekday={WD[d]}
          date={String(d)}
          count={closed || n === 0 ? "" : String(n)}
          label={`${LONG[d]} ${d} December${d === TODAY ? ", today" : ""}, ${closed ? "closed" : `${n} appointments`}`}
          past={d < TODAY}
          today={d === TODAY}
          picked={d === 16}
        />
      );
    })}
  </CalendarStrip>
);
const free = (from: string, to: string, meta: string) => (
  <CalendarAgendaItem key={from} from={from} to={to}>
    <CalendarFree label={`New appointment, Wednesday 16 December at ${from}, free until ${to}`} meta={meta} />
  </CalendarAgendaItem>
);
const inline = (a: Appt) => (
  <CalendarAgendaItem key={`${a.from}-${a.name}`} from={a.from} to={clock(minutes(a.from) + a.mins)}>
    {event(a, 8, "inline")}
  </CalendarAgendaItem>
);
const phone = (
  <CalendarCard phone labelledBy="cal-range">
    {toolbar("week", "Mon 14 Dec to Sun 20 Dec", true)}
    {strip}
    <CalendarSwitchRow checked={false} onCheckedChange={noop} />
    <CalendarAgendaHead title="Wednesday 16 December" meta="4 appointments · open 09:00 to 13:00 and 14:00 to 17:00" />
    <CalendarAgenda label="Wednesday 16 December, in time order">
      {inline(A(16, "09:00", 30, "Salma Dridi", "Check-up and cleaning", BOOKED, { online: true }))}
      {free("09:30", "10:00", "30 min")}
      {inline(A(16, "10:00", 90, "Karim Mansour", "Root canal treatment", BOOKED))}
      {inline(A(16, "10:00", 30, "Omar Zouari", "Check-up and cleaning", BOOKED, { online: true }))}
      {free("11:30", "13:00", "1 h 30 min")}
      <CalendarAgendaItem from="13:00" to="14:00">
        <CalendarAgendaClosed>Closed</CalendarAgendaClosed>
      </CalendarAgendaItem>
      {inline(A(16, "14:00", 60, "Leila Trabelsi", "Filling", BOOKED))}
    </CalendarAgenda>
    <CalendarFooter phone />
  </CalendarCard>
);

/* ---- 7 to 10: states of the whole */

const BONES: Record<number, [number, number]> = { 14: [0, 2], 15: [0, 1], 16: [0, 1], 17: [0, 1], 18: [1, 1], 19: [0, 2] };
const wholeState = (label: string, band: React.ReactNode, content: (d: number) => React.ReactNode) => (
  <CalendarCard labelledBy="cal-range">
    {toolbar("week", "Mon 14 Dec to Sun 20 Dec")}
    {band}
    <CalendarGrid label={label} hours={1} firstHour={9} heads={weekHeads(WEEK)} colMin="56px">
      {WEEK.map((d) => (
        <CalendarDay key={d} label={dayLabel(d)}>
          {content(d)}
        </CalendarDay>
      ))}
    </CalendarGrid>
  </CalendarCard>
);
const sundayClosed = (d: number) =>
  d === 20 && (
    <>
      <CalendarClosed start={0} length={2} />
      <CalendarClosedLabel>Closed</CalendarClosedLabel>
    </>
  );
const loading = wholeState(
  "Loading the appointments",
  <CalendarBand center>
    <CalendarLoading />
  </CalendarBand>,
  (d) => (BONES[d] ? <CalendarBone start={BONES[d][0]} length={BONES[d][1]} /> : sundayClosed(d)),
);
const loadError = wholeState(
  "Week, not loaded",
  <CalendarBand>
    <Notice
      tone="error"
      role="alert"
      title="The appointments could not be loaded."
      actions={
        <Button type="button" variant="secondary" size="sm">
          Try again
        </Button>
      }
    />
  </CalendarBand>,
  sundayClosed,
);
const noHours = wholeState(
  "Week without working hours",
  <CalendarBand>
    <Notice
      tone="info"
      role="status"
      actions={
        <ButtonLink href="#" variant="secondary" size="sm" icon="clock">
          Working hours
        </ButtonLink>
      }
    >
      Working hours are not shown: your account cannot read them.
    </Notice>
  </CalendarBand>,
  () => null,
);
const emptyWeek = wholeState(
  "Empty week",
  <CalendarBand center>
    <CalendarEmpty>No appointments this week.</CalendarEmpty>
  </CalendarBand>,
  sundayClosed,
);

export const gallery: Gallery = {
  root: "dn-calendar",
  items: [weekView, sizes, emptyTime, dayView, phone, blockStates, cases, loading, loadError, noHours, emptyWeek, darkWeek],
};
