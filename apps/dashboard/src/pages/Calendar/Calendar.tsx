import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  Button,
  ButtonLink,
  EmptyState,
  Loader,
  Notice,
  PageHeader,
  SwitchField,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import { useQuery } from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import {
  BOOKING_SETTINGS_QUERY_KEY,
  MY_AVAILABILITY_QUERY_KEY,
  MY_EXCEPTIONS_QUERY_KEY,
} from "pages/Availability/useAvailability";
import Api from "sdks";

import { SectionIcon } from "components/Layout/sectionIcons";
import SEOHelmet from "components/SEO";

import {
  READ_ALL_PATIENTS,
  READ_AVAILABILITY,
  WRITE_APPOINTMENTS,
} from "helpers/clinicAccess";

import AppointmentDetails from "./AppointmentDetails";
import CalendarGrid from "./CalendarGrid";
import {
  gridSpan,
  nextStepStart,
  pieceOnDay,
  Range,
  workingRanges,
} from "./calendarLayout";
import {
  CALENDAR_STATUS_LABELS,
  LEGEND_STATUSES,
  STATUS_SWATCH_CLASSES,
} from "./calendarStatus";
import { CALENDAR_QUERY_KEY, PatientRecord } from "./calendarText";
import {
  CalendarView,
  isKnownTimeZone,
  isLocalDate,
  localDateOf,
  stepDate,
  viewHeading,
  viewRange,
  zonedInstant,
} from "./calendarTime";
import NewAppointmentDialog from "./NewAppointmentDialog";

/** At most this many medical history ids per patients request (the patients API's limit). */
const RECORDS_PER_REQUEST = 100;

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const toggleClass = (active: boolean) =>
  `px-4 py-2 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-primary-500 focus:z-10 ${
    active
      ? "bg-primary-500 text-white dark:bg-primary-600"
      : "bg-white text-gray-800 hover:bg-primary-50 dark:bg-neutral-800 dark:text-gray-100 dark:hover:bg-neutral-700"
  }`;

/**
 * The practice's appointments on a time grid, a day or a week at a time
 * (`?view=day|week&date=YYYY-MM-DD`, so a reload or a link shows the same),
 * in the practice's time zone. Every appointment of the practice is shown,
 * online bookings and those the practice entered, by status; the signed-in
 * dentist's working hours are drawn open and the rest closed. A block opens
 * the appointment's details; a click on an empty future time, or New
 * appointment, starts a new one for a chosen patient in the existing form.
 */
const Calendar = () => {
  const { can } = useAccess();
  const canReadHours = can(READ_AVAILABILITY);
  const canReadPatients = can(READ_ALL_PATIENTS);
  const canEdit = can(WRITE_APPOINTMENTS);
  const canCreate = canEdit && canReadPatients;
  const [params, setParams] = useSearchParams();
  const [showCancelled, setShowCancelled] = useState(true);
  const [opened, setOpened] = useState<CalendarAppointment | null>(null);
  const [newStart, setNewStart] = useState<number | null>(null);
  const [now] = useState(() => Date.now());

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
  const timeZone = zoneKnown ? practiceZone! : browserTimeZone();
  const waitingForZone = canReadHours && settings.isPending;

  const view: CalendarView = params.get("view") === "day" ? "day" : "week";
  const today = localDateOf(now, timeZone);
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
            _id: patient._id.toString(),
            fullName: patient.fullName,
            medicalHistoryId: patient.medicalHistoryId,
            archived: (patient as { archived?: boolean }).archived,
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

  const appointments = (calendar.data?.items ?? []).filter(
    (item) => showCancelled || item.status !== APPOINTMENT_STATUS.CANCELLED,
  );
  const hoursKnown = canReadHours && !!week.data;
  const rules = week.data?.rules ?? [];
  const exceptions = closedDays.data ?? [];
  const pieces = days.flatMap((day) =>
    appointments
      .map((item) => pieceOnDay(item, day, timeZone))
      .filter((piece): piece is Range => !!piece),
  );
  const span = gridSpan(days, hoursKnown ? rules : [], pieces);
  const noHours =
    hoursKnown && days.every((day) => workingRanges(rules, day).length === 0);

  const go = (next: { view?: CalendarView; date?: string }) =>
    setParams({ view: next.view ?? view, date: next.date ?? date });

  /** New appointment: the first future start on a step, from the shown first day's span start. */
  const newAppointmentStart = () => {
    const first = days.find((day) => day >= today) ?? days[0];
    return Math.max(
      nextStepStart(now + 1),
      zonedInstant(first, span.start, timeZone),
    );
  };

  if (waitingForZone) return <Loader />;

  const heading = viewHeading(view, date);

  return (
    <div className="content-wide space-y-6">
      <SEOHelmet
        description="The practice's appointments by day or week"
        title="Calendar - Dashboard"
      />
      <PageHeader
        icon={<SectionIcon.calendar />}
        title="Calendar"
        description={
          <>
            Times in {timeZone}
            {zoneKnown
              ? " (the practice's time zone)"
              : " (your browser's time zone: the practice's is not known)"}
          </>
        }
        actions={
          canCreate && (
            <Button
              variant="primary"
              onClick={() => setNewStart(newAppointmentStart())}
            >
              New appointment
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => go({ date: stepDate(view, date, -1) })}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => go({ date: today })}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => go({ date: stepDate(view, date, 1) })}
          >
            Next
          </Button>
        </div>
        <div
          role="group"
          aria-label="View"
          className="inline-flex overflow-hidden rounded-lg border border-neutral-300 dark:border-neutral-600"
        >
          {(["day", "week"] as const).map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={view === choice}
              onClick={() => go({ view: choice })}
              className={toggleClass(view === choice)}
            >
              {choice === "day" ? "Day" : "Week"}
            </button>
          ))}
        </div>
      </div>

      <h2 className="section-title" aria-live="polite">
        {heading}
      </h2>

      <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-gray-700 dark:text-gray-300">
        <ul
          aria-label="Legend"
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
        >
          {LEGEND_STATUSES.map((status) => (
            <li key={status} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`inline-block h-4 w-4 rounded-sm border-l-4 ${STATUS_SWATCH_CLASSES[status]}`}
              />
              {CALENDAR_STATUS_LABELS[status]}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 rounded-sm border border-neutral-300 bg-white dark:border-neutral-600 dark:bg-neutral-800"
            />
            Open (your working hours)
          </li>
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 rounded-sm border border-neutral-300 bg-neutral-100 dark:border-neutral-600 dark:bg-neutral-900"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(135deg, transparent 0 3px, rgb(128 128 128 / 0.35) 3px 4px)",
              }}
            />
            Closed
          </li>
        </ul>
        <SwitchField
          label="Show cancelled"
          checked={showCancelled}
          onChange={(event) => setShowCancelled(event.target.checked)}
        />
      </div>

      {!canReadHours && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Working hours are not shown: your account cannot read them.
        </p>
      )}
      {noHours && (
        <div className="unified-card">
          <EmptyState
            compact
            icon={<Icons.Clock size="lg" />}
            action={
              <ButtonLink
                as={Link}
                to="/working-hours"
                variant="outline"
                size="sm"
              >
                Working hours
              </ButtonLink>
            }
          >
            You have no working hours on{" "}
            {view === "day" ? "this day" : "these days"}. Set them under Working
            hours.
          </EmptyState>
        </div>
      )}
      {canCreate && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Click an empty time in the future to start a new appointment there.
        </p>
      )}
      {calendar.isError && (
        <Notice role="alert" tone="error">
          The appointments could not be loaded.
        </Notice>
      )}
      {calendar.data?.truncated && (
        <p role="status" className="text-warning-700 dark:text-warning-300">
          There are more appointments than the calendar can show at once; only
          the first ones are shown.
        </p>
      )}
      {calendar.isPending ? (
        <Loader />
      ) : (
        <>
          <p className="sr-only" role="status">
            {appointments.length} appointment
            {appointments.length === 1 ? "" : "s"} shown
          </p>
          <CalendarGrid
            days={days}
            span={span}
            timeZone={timeZone}
            appointments={appointments}
            hoursKnown={hoursKnown}
            rules={rules}
            exceptions={exceptions}
            recordOf={recordOf}
            today={today}
            onOpen={setOpened}
            onCreate={canCreate ? setNewStart : undefined}
          />
        </>
      )}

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
          startsAt={newStart}
          timeZone={timeZone}
          onClose={() => setNewStart(null)}
        />
      )}
    </div>
  );
};

export default Calendar;
