import { useId, useState } from "react";
import { Link } from "react-router";

import { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  AppointmentStatusBadge,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  EmptyState,
  formatLongDay,
  Icon,
  LoaderInline,
  Notice,
  PageHeader,
  useIsPhone,
} from "@nizar-repo/ui";
import { useQuery } from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import { BOOKING_SETTINGS_QUERY_KEY } from "pages/Availability/useAvailability";
import Api from "sdks";

import { onlineBookingsQuery } from "components/Layout/useWaitingBookings";

import { READ_ALL_PATIENTS, READ_AVAILABILITY } from "helpers/clinicAccess";

import { greetingOf } from "./homeText";
import { formatDuration } from "../Acts/Forms/ActForm/actFields";
import {
  actsOf,
  CALENDAR_QUERY_KEY,
  CALENDAR_STATUS_LABELS,
  isOnline,
  patientNameOf,
  PatientRecord,
  patientRecordPath,
  STATUS_CLASS,
} from "../Calendar/calendarText";
import {
  addDays,
  isKnownTimeZone,
  localDateOf,
  shortDay,
  timeOf,
  zonedInstant,
  zonedParts,
} from "../Calendar/calendarTime";

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const startOf = (appointment: { startsAt: string }) => new Date(appointment.startsAt).getTime();
const endOf = (appointment: { endsAt: string }) => new Date(appointment.endsAt).getTime();

const holdsTime = (appointment: CalendarAppointment) =>
  appointment.status !== APPOINTMENT_STATUS.CANCELLED;

/**
 * Home with today's work (proposals f07-03d and f07-03e): the next
 * appointment and the one in progress, today's appointments as the
 * calendar's day list (each opens where the dashboard already acts on it),
 * the online bookings waiting to be linked, and quick ways on. All from
 * the existing endpoints (the calendar's and the Online bookings list).
 */
const TodayHome = ({ name }: { name?: string }) => {
  const phone = useIsPhone();
  const { can } = useAccess();
  const canReadHours = can(READ_AVAILABILITY);
  const canReadPatients = can(READ_ALL_PATIENTS);
  const [now] = useState(() => Date.now());
  const todayId = useId();
  const nextId = useId();
  const waitingId = useId();
  const quickId = useId();

  const settings = useQuery({
    queryKey: BOOKING_SETTINGS_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getBookingSettings(),
    enabled: canReadHours,
    refetchOnWindowFocus: false,
  });
  const practiceZone = settings.data?.timezone;
  const timeZone = isKnownTimeZone(practiceZone) ? practiceZone : browserTimeZone();
  const waitingForZone = canReadHours && settings.isPending;
  const today = localDateOf(now, timeZone);
  const from = zonedInstant(today, 0, timeZone);
  const to = zonedInstant(addDays(today, 1), 0, timeZone);

  const calendar = useQuery({
    queryKey: [...CALENDAR_QUERY_KEY, from, to],
    queryFn: () =>
      Api.medicalHistoriesSDK.getCalendarAppointments({
        query: { from: new Date(from).toISOString(), to: new Date(to).toISOString() },
      }),
    enabled: !waitingForZone,
    refetchOnWindowFocus: false,
  });
  const list = (calendar.data?.items ?? [])
    .filter((item) => startOf(item) < to && endOf(item) > from)
    .sort((a, b) => startOf(a) - startOf(b));

  const historyIds = [
    ...new Set(list.map((item) => item.medicalHistoryId).filter((id): id is string => !!id)),
  ].sort();
  const records = useQuery({
    queryKey: ["calendar-patients", historyIds.join(",")],
    queryFn: async () => {
      const page = await Api.patientsSDK.getPatientData({
        query: { medicalHistoryIds: historyIds.join(","), limit: 100 },
      });
      return page.items.map(
        (patient): PatientRecord => ({
          _id: patient._id,
          fullName: patient.fullName,
          medicalHistoryId: patient.medicalHistoryId,
          archived: patient.archived,
        }),
      );
    },
    enabled: canReadPatients && historyIds.length > 0,
    refetchOnWindowFocus: false,
  });
  const recordOf = (appointment: CalendarAppointment) =>
    appointment.medicalHistoryId
      ? records.data?.find((record) => record.medicalHistoryId === appointment.medicalHistoryId)
      : undefined;

  /** Where the dashboard already opens an appointment. */
  const hrefOf = (appointment: CalendarAppointment) => {
    if (isOnline(appointment)) return "/online-bookings";
    const record = recordOf(appointment);
    return record ? patientRecordPath(record) : `/calendar?view=day&date=${today}`;
  };

  const bookings = useQuery({ ...onlineBookingsQuery("", 1), refetchOnWindowFocus: false });
  const waiting = (bookings.data?.items ?? []).filter(
    (booking) => booking.status === APPOINTMENT_STATUS.BOOKED && !booking.medicalHistoryId,
  );

  const loading = waitingForZone || calendar.isPending;
  // Next is the next one still to come: not one already marked completed or no-show.
  const next = list.find((item) => item.status === APPOINTMENT_STATUS.BOOKED && startOf(item) > now);
  const current = list.find((item) => holdsTime(item) && startOf(item) <= now && endOf(item) > now);
  const size = phone ? "lg" : "md";
  const nowParts = zonedParts(now, timeZone);

  const greeting = `${greetingOf(nowParts.minutes)}${name ? `, ${name}` : ""}. ${formatLongDay(today)} ${today.slice(0, 4)}.`;

  /* ---- Next appointment */
  const nextCard = next && (
    <Card as="section" padding="none" round={phone} aria-labelledby={nextId}>
      <CardHeader title="Next appointment" titleId={nextId} badge={<AppointmentStatusBadge status={next.status} />} />
      <div className={cx("flex items-center px-6", phone ? "gap-4 pt-4" : "gap-6 pt-6")}>
        <div className="shrink-0">
          <p className={cx(phone ? "text-page-title-phone" : "text-page-title", "m-0 tabular-nums")}>
            {timeOf(startOf(next), timeZone)}
          </p>
          <p className="text-small m-0 text-text-muted">to {timeOf(endOf(next), timeZone)}</p>
        </div>
        <div className={cx("min-w-0 border-l border-border", phone ? "pl-4" : "pl-6")}>
          <p className="text-card-title m-0">{patientNameOf(next, recordOf(next))}</p>
          <p className="text-body m-0 text-text-muted">
            {actsOf(next)} · starts in {formatDuration(Math.ceil((startOf(next) - now) / 60000))}
          </p>
        </div>
      </div>
      {current && (
        <CardBody>
          <CardRow term="Now">
            {timeOf(startOf(current), timeZone)} to {timeOf(endOf(current), timeZone)}:{" "}
            {patientNameOf(current, recordOf(current))}, {actsOf(current)}
          </CardRow>
        </CardBody>
      )}
      <CardFooter>
        <ButtonLink as={Link} to={hrefOf(next)} variant="secondary" size={size} full={phone}>
          {isOnline(next) ? "Open in Online bookings" : "Open the patient's appointments"}
        </ButtonLink>
      </CardFooter>
    </Card>
  );

  /* ---- Today */
  const openCalendar = (buttonSize: "sm" | "md" | "lg") => (
    <ButtonLink as={Link} to="/calendar" variant="secondary" size={buttonSize} icon="calendar">
      Open the calendar
    </ButtonLink>
  );
  let todayBody: React.ReactNode;
  if (loading)
    todayBody = (
      <div className="dn-calendar__band dn-calendar__band--center">
        <LoaderInline>Loading today&apos;s appointments...</LoaderInline>
      </div>
    );
  else if (calendar.isError)
    todayBody = (
      <div className="dn-calendar__band">
        <Notice
          tone="error"
          role="alert"
          title="Today's appointments could not be loaded."
          actions={
            <Button
              type="button"
              variant="secondary"
              size={phone ? "lg" : "sm"}
              loading={calendar.isRefetching}
              loadingLabel="Trying again..."
              onClick={() => void calendar.refetch()}
            >
              Try again
            </Button>
          }
        />
      </div>
    );
  else if (list.length === 0)
    todayBody = (
      <EmptyState icon="calendar" action={openCalendar(size)}>
        No appointments today.
      </EmptyState>
    );
  else
    todayBody = (
      <>
        <ol className="dn-calendar__agenda" aria-label="Today, in time order">
          {list.map((appointment) => {
            const record = recordOf(appointment);
            const online = isOnline(appointment);
            const from = timeOf(startOf(appointment), timeZone);
            const to = timeOf(endOf(appointment), timeZone);
            return (
              <li key={appointment._id} className="dn-calendar__agenda-item">
                <span className="dn-calendar__agenda-time">
                  {from}
                  <span className="dn-calendar__agenda-end">{to}</span>
                </span>
                <Link
                  to={hrefOf(appointment)}
                  className={cx(
                    "dn-calendar__event",
                    `dn-calendar__event--${STATUS_CLASS[appointment.status]}`,
                    "dn-calendar__event--inline no-underline",
                  )}
                  aria-label={`${from} to ${to}, ${patientNameOf(appointment, record)}, ${actsOf(appointment)}, ${
                    CALENDAR_STATUS_LABELS[appointment.status]
                  }${online ? ", booked online" : ""}`}
                >
                  <span className="dn-calendar__event-main">
                    <span className="dn-calendar__event-name">
                      {patientNameOf(appointment, record)}
                      {online && <Icon name="calendar-check" className="dn-calendar__event-mark" />}
                    </span>
                    <span className="dn-calendar__event-act">{actsOf(appointment)}</span>
                  </span>
                  <AppointmentStatusBadge status={appointment.status} />
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="dn-calendar__footer">
          <Icon name="calendar-check" />
          <span>Booked online: opens in Online bookings. The others open the patient&apos;s appointments.</span>
        </p>
      </>
    );
  const showCount = !loading && !calendar.isError && list.length > 0;
  const todaySection = (
    <section className={cx("dn-calendar", phone && "dn-calendar--phone")} aria-labelledby={todayId}>
      <div className="dn-calendar__agenda-head flex items-start justify-between gap-3">
        <div>
          <h2 className="dn-calendar__agenda-title" id={todayId}>
            Today
          </h2>
          {showCount && (
            <p className="dn-calendar__agenda-meta">
              {list.length} appointment{list.length === 1 ? "" : "s"}, in time order
            </p>
          )}
        </div>
        {showCount && !phone && openCalendar("sm")}
      </div>
      {todayBody}
    </section>
  );

  /* ---- Online bookings waiting to be linked */
  let waitingBody: React.ReactNode;
  if (bookings.isPending)
    waitingBody = (
      <div className="px-6 pt-4">
        <LoaderInline>Loading the online bookings...</LoaderInline>
      </div>
    );
  else if (bookings.isError)
    waitingBody = (
      <div className="px-6 pt-4">
        <Notice
          tone="error"
          role="alert"
          title="The online bookings could not be loaded."
          actions={
            <Button
              type="button"
              variant="secondary"
              size={phone ? "lg" : "sm"}
              loading={bookings.isRefetching}
              loadingLabel="Trying again..."
              onClick={() => void bookings.refetch()}
            >
              Try again
            </Button>
          }
        />
      </div>
    );
  else if (waiting.length === 0)
    waitingBody = (
      <EmptyState compact icon="calendar-check">
        No online booking is waiting to be linked.
      </EmptyState>
    );
  else
    waitingBody = (
      <>
        <p className="text-small m-0 px-6 pt-4 text-text-muted">
          Not in a patient record yet. Link each one to a patient, or cancel it, in Online bookings.
        </p>
        <CardBody>
          {waiting.map((booking) => {
            const start = startOf(booking);
            return (
              <CardRow key={booking._id} term={`${shortDay(localDateOf(start, timeZone))}, ${timeOf(start, timeZone)}`}>
                <strong>{booking.patientSnapshot?.fullName ?? "Patient"}</strong>
                <br />
                {booking.acts
                  .map((act) => act.name)
                  .filter(Boolean)
                  .join(", ") || "No act"}
              </CardRow>
            );
          })}
        </CardBody>
      </>
    );
  const waitingCard = (
    <Card as="section" padding="none" termsWide round={phone} aria-labelledby={waitingId}>
      <CardHeader
        title="Online bookings waiting to be linked"
        titleId={waitingId}
        badge={waiting.length > 0 ? <Badge tone="info">{String(waiting.length)}</Badge> : undefined}
      />
      {waitingBody}
      <CardFooter>
        <ButtonLink as={Link} to="/online-bookings" variant="secondary" size={size} full={phone}>
          Open Online bookings
        </ButtonLink>
      </CardFooter>
    </Card>
  );

  /* ---- Quick actions */
  const quickCard = (
    <Card as="section" round={phone} aria-labelledby={quickId} className="flex flex-col gap-4">
      <h2 className="text-card-title m-0" id={quickId}>
        Quick actions
      </h2>
      <div className="flex flex-col gap-2.5">
        <ButtonLink as={Link} to="/patients/add" variant="secondary" icon="plus" size={size} full>
          Add patient
        </ButtonLink>
        <ButtonLink as={Link} to="/calendar" variant="secondary" icon="calendar" size={size} full>
          Calendar
        </ButtonLink>
        <ButtonLink as={Link} to="/acts" variant="secondary" icon="clipboard-list" size={size} full>
          Acts
        </ButtonLink>
      </div>
    </Card>
  );

  return (
    <>
      <PageHeader icon="home" title="Home" count={greeting} />
      {phone ? (
        <div className="flex flex-col gap-4">
          {nextCard}
          {todaySection}
          {waitingCard}
          {quickCard}
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,calc(var(--space-96)*4+var(--space-16)))] items-start gap-6">
          <div className="flex min-w-0 flex-col gap-6">
            {nextCard}
            {todaySection}
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            {waitingCard}
            {quickCard}
          </div>
        </div>
      )}
    </>
  );
};

export default TodayHome;
