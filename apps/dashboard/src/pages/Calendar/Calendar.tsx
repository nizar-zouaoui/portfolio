import React, { useId, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  Button,
  ButtonLink,
  countLabel,
  Notice,
  PageHeader,
  useIsPhone,
} from "@nizar-repo/ui";
import { useQuery } from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import {
  BOOKING_SETTINGS_QUERY_KEY,
  MY_AVAILABILITY_QUERY_KEY,
  MY_EXCEPTIONS_QUERY_KEY,
} from "pages/Availability/useAvailability";
import Api from "sdks";

import SEOHelmet from "components/SEO";

import {
  READ_ALL_PATIENTS,
  READ_AVAILABILITY,
  WRITE_APPOINTMENTS,
} from "helpers/clinicAccess";

import AppointmentDetails from "./AppointmentDetails";
import { gridSpan, nextStepStart, pieceOnDay, Range } from "./calendarLayout";
import {
  agendaRows,
  DayModel,
  dayModel,
  isOutsideHours,
  SLOT_MINUTES,
  slotStarts,
} from "./calendarModel";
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
} from "./CalendarParts";
import {
  actsOf,
  blockName,
  CALENDAR_QUERY_KEY,
  isOnline,
  patientNameOf,
  PatientRecord,
} from "./calendarText";
import {
  CalendarView,
  clockLabel,
  dayLabel,
  isKnownTimeZone,
  isLocalDate,
  localDateOf,
  stepDate,
  viewHeading,
  viewRange,
  weekdayShort,
  zonedInstant,
  zonedParts,
} from "./calendarTime";
import NewAppointmentDialog from "./NewAppointmentDialog";
import { formatDuration } from "../Acts/Forms/ActForm/actFields";

/** At most this many medical history ids per patients request (the patients API's limit). */
const RECORDS_PER_REQUEST = 100;

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;


/**
 * The practice's appointments on the Calendar (`dn-calendar`), a week or a
 * day at a time (`?view=day|week&date=YYYY-MM-DD`, so a reload or a link
 * shows the same), in the practice's time zone. Every appointment of the
 * practice is shown, online bookings and those the practice entered, by
 * status; the signed-in dentist's working hours are drawn open and the rest
 * closed. A block opens the appointment's details; a free future half hour
 * (a slot), or New appointment, starts a new one for a chosen patient in the
 * existing form. On a phone the week is a strip of days over the picked
 * day's list.
 */
const Calendar = () => {
  const phone = useIsPhone();
  const { can } = useAccess();
  const canReadHours = can(READ_AVAILABILITY);
  const canReadPatients = can(READ_ALL_PATIENTS);
  const canEdit = can(WRITE_APPOINTMENTS);
  const canCreate = canEdit && canReadPatients;
  const [params, setParams] = useSearchParams();
  const [showCancelled, setShowCancelled] = useState(true);
  const [opened, setOpened] = useState<CalendarAppointment | null>(null);
  const [newStart, setNewStart] = useState<{
    startsAt: number;
    outside: boolean;
  } | null>(null);
  const [now] = useState(() => Date.now());
  const [active, setActive] = useState<string | null>(null);
  const [elements] = useState(() => new Map<string, HTMLButtonElement>());
  const rangeId = useId();

  const settings = useQuery({
    queryKey: BOOKING_SETTINGS_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getBookingSettings(),
    enabled: canReadHours,
    refetchOnWindowFocus: false,
  });
  const week = useQuery({
    queryKey: MY_AVAILABILITY_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getMyAvailability(),
    enabled: canReadHours,
    refetchOnWindowFocus: false,
  });
  const closedDays = useQuery({
    queryKey: MY_EXCEPTIONS_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getMyAvailabilityExceptions(),
    enabled: canReadHours,
    refetchOnWindowFocus: false,
  });

  const practiceZone = settings.data?.timezone;
  const zoneKnown = isKnownTimeZone(practiceZone);
  const timeZone = zoneKnown ? practiceZone : browserTimeZone();
  const waitingForZone = canReadHours && settings.isPending;

  const view: CalendarView = params.get("view") === "day" ? "day" : "week";
  const today = localDateOf(now, timeZone);
  const nowMinutes = zonedParts(now, timeZone).minutes;
  const rawDate = params.get("date");
  const date = isLocalDate(rawDate) ? rawDate : today;
  const { days, from, to } = viewRange(view, date, timeZone);

  const calendar = useQuery({
    queryKey: [...CALENDAR_QUERY_KEY, from, to],
    queryFn: () =>
      Api.medicalHistoriesSDK.getCalendarAppointments({
        query: {
          from: new Date(from).toISOString(),
          to: new Date(to).toISOString(),
        },
      }),
    enabled: !waitingForZone,
    refetchOnWindowFocus: false,
  });

  // The patient records of the appointments the practice entered (names and links).
  const historyIds = useMemo(
    () =>
      [
        ...new Set(
          (calendar.data?.items ?? [])
            .map((item) => item.medicalHistoryId)
            .filter((id): id is string => !!id),
        ),
      ].sort(),
    [calendar.data],
  );
  const records = useQuery({
    queryKey: ["calendar-patients", historyIds.join(",")],
    queryFn: async () => {
      const found: PatientRecord[] = [];
      for (
        let index = 0;
        index < historyIds.length;
        index += RECORDS_PER_REQUEST
      ) {
        const ids = historyIds.slice(index, index + RECORDS_PER_REQUEST);
        const page = await Api.patientsSDK.getPatientData({
          query: {
            medicalHistoryIds: ids.join(","),
            limit: RECORDS_PER_REQUEST,
          },
        });
        for (const patient of page.items)
          found.push({
            _id: patient._id,
            fullName: patient.fullName,
            medicalHistoryId: patient.medicalHistoryId,
            archived: patient.archived,
          });
      }
      return found;
    },
    enabled: canReadPatients && historyIds.length > 0,
    refetchOnWindowFocus: false,
  });
  const recordOf = (appointment: CalendarAppointment) =>
    appointment.medicalHistoryId
      ? records.data?.find(
          (record) => record.medicalHistoryId === appointment.medicalHistoryId,
        )
      : undefined;

  const loading = waitingForZone || calendar.isPending;
  const failed = !loading && calendar.isError;
  const appointments = (calendar.data?.items ?? []).filter(
    (item) => showCancelled || item.status !== APPOINTMENT_STATUS.CANCELLED,
  );
  const hoursKnown = canReadHours && !!week.data;
  const rules = useMemo(() => week.data?.rules ?? [], [week.data]);
  const exceptions = useMemo(() => closedDays.data ?? [], [closedDays.data]);
  const pieces = days.flatMap((day) =>
    appointments
      .map((item) => pieceOnDay(item, day, timeZone))
      .filter((piece): piece is Range => !!piece),
  );
  const span = gridSpan(days, hoursKnown ? rules : [], pieces);
  const modelOf = (day: string): DayModel =>
    dayModel({
      date: day,
      span,
      timeZone,
      appointments,
      hoursKnown,
      rules,
      exceptions,
    });
  const models = days.map(modelOf);
  const noHours = hoursKnown && models.every((model) => model.fullyClosed);

  const go = (next: { view?: CalendarView; date?: string }) =>
    setParams({ view: next.view ?? view, date: next.date ?? date });
  const step = (direction: -1 | 1) =>
    go({ date: stepDate(view, date, direction) });

  /** Opens the New appointment dialog for a start, saying whether it is outside the working hours. */
  const startNew = (startsAt: number) => {
    const parts = zonedParts(startsAt, timeZone);
    const model = models.find((entry) => entry.date === parts.date) ?? modelOf(parts.date);
    setNewStart({
      startsAt,
      outside: hoursKnown && isOutsideHours(model, parts.minutes),
    });
  };

  /** New appointment: the first future start on a step, from the shown first day's span start. */
  const newAppointmentStart = () => {
    const first = days.find((day) => day >= today) ?? days[0];
    return Math.max(
      nextStepStart(now + 1),
      zonedInstant(first, span.start, timeZone),
    );
  };

  const heading = viewHeading(view, date);
  const halfHours = (minutes: number) => (minutes - span.start) / SLOT_MINUTES;
  const totalHalfHours = halfHours(span.end);
  const nowShown =
    days.includes(today) &&
    nowMinutes >= span.start &&
    nowMinutes <= span.end;

  /* ---- the message band (one at a time) */

  const smallSize = phone ? "lg" : "sm";
  const workingHoursLink = (
    <ButtonLink
      as={Link}
      to="/working-hours"
      variant="secondary"
      size={smallSize}
      icon="clock"
    >
      Working hours
    </ButtonLink>
  );
  let band: React.ReactNode = null;
  if (loading)
    band = (
      <CalendarBand center>
        <CalendarLoading />
      </CalendarBand>
    );
  else if (failed)
    band = (
      <CalendarBand>
        <Notice
          tone="error"
          role="alert"
          title="The appointments could not be loaded."
          actions={
            <Button
              type="button"
              variant="secondary"
              size={smallSize}
              loading={calendar.isRefetching}
              loadingLabel="Trying again..."
              onClick={() => void calendar.refetch()}
            >
              Try again
            </Button>
          }
        />
      </CalendarBand>
    );
  else if (!canReadHours)
    band = (
      <CalendarBand>
        <Notice tone="info" actions={workingHoursLink}>
          Working hours are not shown: your account cannot read them.
        </Notice>
      </CalendarBand>
    );
  else if (calendar.data?.truncated)
    band = (
      <CalendarBand>
        <Notice tone="warning" role="status">
          There are more appointments than the calendar can show at once; only
          the first ones are shown.
        </Notice>
      </CalendarBand>
    );
  else if (noHours)
    band = (
      <CalendarBand>
        <Notice tone="info" actions={workingHoursLink}>
          {`You have no working hours on ${view === "day" ? "this day" : "these days"}. Set them under Working hours.`}
        </Notice>
      </CalendarBand>
    );
  else if (appointments.length === 0)
    band = (
      <CalendarBand center>
        <CalendarEmpty>
          {view === "day"
            ? "No appointments this day."
            : "No appointments this week."}
        </CalendarEmpty>
      </CalendarBand>
    );

  /* ---- a block, in the grid or in the phone's list */

  const eventOf = (
    model: DayModel,
    block: DayModel["blocks"][number],
    kind: "grid" | "wide" | "inline",
    extra: { tabIndex?: number; register?: (element: HTMLButtonElement | null) => void } = {},
  ) => {
    const { appointment, piece, lane } = block;
    const record = recordOf(appointment);
    return (
      <CalendarEvent
        key={`${appointment._id}-${model.date}`}
        ref={extra.register}
        kind={kind}
        status={appointment.status}
        start={halfHours(piece.start)}
        length={Math.max(piece.end - piece.start, 15) / SLOT_MINUTES}
        lane={lane.lane}
        lanes={lane.lanes}
        short={piece.end - piece.start <= SLOT_MINUTES}
        from={clockLabel(piece.start)}
        to={clockLabel(piece.end)}
        name={patientNameOf(appointment, record)}
        act={actsOf(appointment)}
        online={isOnline(appointment)}
        selected={opened?._id === appointment._id}
        label={blockName(appointment, timeZone, record)}
        tabIndex={extra.tabIndex}
        onClick={() => setOpened(appointment)}
      />
    );
  };

  /* ---- the grid (desktop) */

  const register = (key: string) => (element: HTMLButtonElement | null) => {
    if (element) elements.set(key, element);
    else elements.delete(key);
  };

  // Each column's focusable items in time order (blocks before slots at one time).
  const columns: { key: string; at: number; block?: DayModel["blocks"][number]; slot?: number }[][] =
    models.map((model) => {
      const items: { key: string; at: number; block?: DayModel["blocks"][number]; slot?: number }[] =
        loading || failed
          ? []
          : model.blocks.map((block) => ({
              key: `b-${block.appointment._id}-${model.date}`,
              at: block.piece.start,
              block,
            }));
      if (canCreate && !loading && !failed)
        for (const minutes of slotStarts(model, span, now, timeZone))
          items.push({ key: `s-${model.date}-${minutes}`, at: minutes + 0.5, slot: minutes });
      return items.sort((a, b) => a.at - b.at);
    });
  const allKeys = columns.flat().map((item) => item.key);
  const defaultKey =
    columns[days.indexOf(today)]?.[0]?.key ?? allKeys[0];
  const activeKey = active && allKeys.includes(active) ? active : defaultKey;

  const onGridKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const current = [...elements.entries()].find(
      ([, element]) => element === event.target,
    )?.[0];
    if (!current) return;
    const col = columns.findIndex((items) =>
      items.some((item) => item.key === current),
    );
    const index = columns[col].findIndex((item) => item.key === current);
    const at = columns[col][index].at;
    const nearest = (target: number) => {
      const items = columns[target];
      if (!items?.length) return undefined;
      return items.reduce((best, item) =>
        Math.abs(item.at - at) < Math.abs(best.at - at) ? item : best,
      ).key;
    };
    let next: string | undefined;
    switch (event.key) {
      case "ArrowDown":
        next = columns[col][index + 1]?.key;
        break;
      case "ArrowUp":
        next = columns[col][index - 1]?.key;
        break;
      case "Home":
        next = columns[col][0]?.key;
        break;
      case "End":
        next = columns[col][columns[col].length - 1]?.key;
        break;
      case "ArrowRight":
        next = nearest(col + 1);
        break;
      case "ArrowLeft":
        next = nearest(col - 1);
        break;
      case "PageUp":
        event.preventDefault();
        step(-1);
        return;
      case "PageDown":
        event.preventDefault();
        step(1);
        return;
      default:
        return;
    }
    event.preventDefault();
    if (next) {
      setActive(next);
      elements.get(next)?.focus();
    }
  };

  const grid = (
    <CalendarGrid
      label={
        loading
          ? "Loading the appointments"
          : view === "week"
            ? `Week of ${heading}`
            : heading
      }
      hours={(span.end - span.start) / 60}
      firstHour={span.start / 60}
      heads={days.map((day) => ({
        key: day,
        weekday: weekdayShort(day),
        date: String(Number(day.slice(8, 10))),
        past: day < today,
        today: day === today,
      }))}
      nowAt={nowShown && !loading ? halfHours(nowMinutes) : undefined}
      nowLabel={clockLabel(nowMinutes)}
      onKeyDown={onGridKey}
    >
      {models.map((model, col) => (
        <CalendarDay
          key={model.date}
          label={`${dayLabel(model.date)}${view === "week" && model.date === today ? " (today)" : ""}`}
        >
          {model.closed.map((range) => (
            <CalendarClosed
              key={range.start}
              start={halfHours(range.start)}
              length={(range.end - range.start) / SLOT_MINUTES}
            />
          ))}
          {model.closedLabel && (
            <CalendarClosedLabel>{model.closedLabel}</CalendarClosedLabel>
          )}
          {loading &&
            !model.fullyClosed && (
              <CalendarBone
                start={Math.min(col % 3, Math.max(totalHalfHours - 2, 0))}
                length={Math.min(1 + (col % 2), totalHalfHours)}
              />
            )}
          {columns[col].map((item) =>
            item.block
              ? eventOf(model, item.block, view === "day" ? "wide" : "grid", {
                  tabIndex: item.key === activeKey ? 0 : -1,
                  register: register(item.key),
                })
              : item.slot !== undefined && (
                  <CalendarSlot
                    key={item.key}
                    ref={register(item.key)}
                    start={halfHours(item.slot)}
                    time={clockLabel(item.slot)}
                    label={`New appointment, ${dayLabel(model.date)} at ${clockLabel(item.slot)}`}
                    wide={view === "day"}
                    tooltip={
                      halfHours(item.slot) >= totalHalfHours - 2
                        ? "top"
                        : "bottom"
                    }
                    end={view === "week" && col === days.length - 1}
                    tabIndex={item.key === activeKey ? 0 : -1}
                    onClick={() =>
                      startNew(zonedInstant(model.date, item.slot ?? 0, timeZone))
                    }
                  />
                ),
          )}
          {nowShown && !loading && model.date === today && (
            <CalendarNow at={halfHours(nowMinutes)} />
          )}
        </CalendarDay>
      ))}
    </CalendarGrid>
  );

  /* ---- the phone: the strip and the picked day's list */

  const picked = models.find((model) => model.date === date) ?? models[0];
  const pickedLabel = dayLabel(picked.date);
  const pickedCount = picked.blocks.length;
  const openText = picked.open
    .map((range) => `${clockLabel(range.start)} to ${clockLabel(range.end)}`)
    .join(" and ");
  const agendaMeta = picked.fullyClosed
    ? (picked.closedLabel ?? "Closed")
    : `${countLabel(pickedCount, "appointment")}${hoursKnown && openText ? ` · open ${openText}` : ""}`;
  const rows = agendaRows({
    day: picked,
    span,
    nowMinutes:
      picked.date === today ? nowMinutes : picked.date < today ? 1440 : null,
  }).filter((row) => row.kind !== "free" || canCreate);

  const phoneDay = (
    <>
      {view === "week" && (
        <CalendarStrip>
          {models.map((model) => {
            const n = model.blocks.length;
            return (
              <CalendarStripDay
                key={model.date}
                weekday={weekdayShort(model.date)}
                date={String(Number(model.date.slice(8, 10)))}
                count={model.fullyClosed || n === 0 || loading ? "" : String(n)}
                label={`${dayLabel(model.date)}${model.date === today ? ", today" : ""}, ${
                  model.fullyClosed ? "closed" : countLabel(n, "appointment")
                }`}
                past={model.date < today}
                today={model.date === today}
                picked={model.date === picked.date}
                onClick={() => go({ date: model.date })}
              />
            );
          })}
        </CalendarStrip>
      )}
      {!loading && (
        <CalendarSwitchRow
          checked={showCancelled}
          onCheckedChange={setShowCancelled}
        />
      )}
      {!loading && !failed && (
        <>
          <CalendarAgendaHead title={pickedLabel} meta={agendaMeta} />
          <CalendarAgenda label={`${pickedLabel}, in time order`}>
            {rows.map((row) => (
              <CalendarAgendaItem
                key={`${row.kind}-${row.start}-${row.kind === "block" ? row.block.appointment._id : ""}`}
                from={clockLabel(row.start)}
                to={clockLabel(row.end)}
              >
                {row.kind === "block" ? (
                  eventOf(picked, row.block, "inline")
                ) : row.kind === "free" ? (
                  <CalendarFree
                    label={`New appointment, ${pickedLabel} at ${clockLabel(row.start)}, ${
                      row.outside
                        ? "outside working hours"
                        : `free until ${clockLabel(row.end)}`
                    }`}
                    meta={row.outside ? "Closed" : formatDuration(row.end - row.start)}
                    onClick={() =>
                      startNew(zonedInstant(picked.date, row.start, timeZone))
                    }
                  />
                ) : (
                  <CalendarAgendaClosed>{row.label}</CalendarAgendaClosed>
                )}
              </CalendarAgendaItem>
            ))}
          </CalendarAgenda>
        </>
      )}
    </>
  );

  return (
    <>
      <SEOHelmet
        description="The practice's appointments by day or week"
        title="Calendar"
      />
      <PageHeader
        icon="calendar"
        title="Calendar"
        count={`Times in ${timeZone}${
          zoneKnown
            ? " (the practice's time zone)"
            : " (your browser's time zone: the practice's is not known)"
        }`}
        actions={
          canCreate && (
            <Button
              type="button"
              icon="plus"
              size={phone ? "lg" : "md"}
              full={phone}
              onClick={() => startNew(newAppointmentStart())}
            >
              New appointment
            </Button>
          )
        }
      />

      <CalendarCard phone={phone} labelledBy={rangeId}>
        <CalendarToolbar
          view={view}
          range={heading}
          rangeId={rangeId}
          phone={phone}
          showCancelled={showCancelled}
          onToday={() => go({ date: today })}
          onPrevious={() => step(-1)}
          onNext={() => step(1)}
          onView={(choice) => go({ view: choice })}
          onShowCancelled={setShowCancelled}
        />
        {!phone && <CalendarLegend />}
        {band}
        {phone ? phoneDay : grid}
        {canCreate && !loading && !(phone && failed) && (
          <CalendarFooter phone={phone} />
        )}
      </CalendarCard>

      {opened && (
        <AppointmentDetails
          appointment={opened}
          timeZone={timeZone}
          record={recordOf(opened)}
          recordsLoading={records.isFetching}
          canEdit={canEdit}
          onClose={() => setOpened(null)}
        />
      )}
      {newStart !== null && (
        <NewAppointmentDialog
          startsAt={newStart.startsAt}
          timeZone={timeZone}
          outsideHours={newStart.outside}
          onClose={() => setNewStart(null)}
        />
      )}
    </>
  );
};

export default Calendar;
