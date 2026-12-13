"use client";
import { useContext, useEffect, useId, useState } from "react";

import { ToastContext } from "@nizar-repo/toast/Context/ToastContext";
import {
  AppointmentCard,
  appointmentPrice,
  AppointmentStatusBadge,
  Button,
  ButtonLink,
  Card,
  dateTileParts,
  EmptyState,
  LoaderInline,
  Notice,
  PatientShellPage,
  PaymentStatusBadge,
  useConfirm,
  useIsPhone,
  useLinkComponent,
} from "@nizar-repo/ui";
import { cx } from "@nizar-repo/ui/src/utils/classNames";

import {
  durationLabel,
  formatDateTime,
  formatPrice,
  PatientAppointment,
  PatientAppointmentsPage,
  PAYMENT_LABELS,
} from "helpers/booking";
import { doctorName, PublicDoctor } from "helpers/doctors";
import {
  cancelAppointment,
  fetchDoctorsById,
  fetchMyAppointments,
  removeConnection,
} from "helpers/patientClient";

/** Shown instead of the doctor's name when the doctor is no longer public. */
export const UNKNOWN_DOCTOR_LABEL = "Your dentist";
/** The foot line of an appointment that comes from the practice's patient record. */
export const FROM_RECORD_LABEL = "From your record at this practice.";
export const REMOVE_CONNECTION_LABEL = "Remove my connection to this practice";
export const REMOVE_CONNECTION_EXPLANATION =
  "The practice connected your account to your patient record there, so you see the appointments it entered. If you remove the connection, those appointments disappear from this list. Your own online bookings stay, and the practice keeps your record.";
export const LIST_FAILED = "Your appointments could not be loaded.";

/** The question before a cancellation: the appointment, then what happens. */
export const cancelQuestion = (when: string, dentist: string) => `${when} with ${dentist}. The time is freed for others.`;

type Props = { now?: Date };

/** The reason: the acts stored on the appointment (never the acts as they are now), and its length. */
const reasonOf = (appointment: PatientAppointment) => {
  const names = appointment.acts.map((act) => act.name).filter(Boolean).join(", ");
  const length = durationLabel(appointment.startsAt, appointment.endsAt);
  if (!names) return null;
  return length ? `${names} (${length})` : names;
};

/** The foot line: until when it may be cancelled, why it no longer can, or where it comes from. */
const footLine = (appointment: PatientAppointment, phoneNumber: string | undefined, isUpcoming: boolean) => {
  if (appointment.linkedRecord) return FROM_RECORD_LABEL;
  if (appointment.status !== "BOOKED" || !isUpcoming) return null;
  const { cancelUntil, timezone } = appointment;
  if (appointment.canCancel)
    return cancelUntil ? `You can cancel it online until ${formatDateTime(cancelUntil, timezone)}.` : null;
  const until = cancelUntil ? `Cancelling online was possible until ${formatDateTime(cancelUntil, timezone)}. ` : "";
  return `${until}To cancel now, call the practice${phoneNumber ? ` on ${phoneNumber}` : ""}.`;
};

type CardProps = {
  appointment: PatientAppointment;
  doctor: PublicDoctor | undefined;
  isUpcoming: boolean;
  onChanged: (updated: PatientAppointment) => void;
  onConnectionRemoved: () => void;
};

/**
 * One appointment (AppointmentCard): the dentist and practice, the status,
 * the time, reason, price and note, and the foot line with "Cancel
 * appointment" (before the deadline) or "Remove my connection to this
 * practice" (an appointment from the practice's record). A refusal shows in
 * a Notice inside the card.
 */
const MyAppointmentCard = ({ appointment, doctor, isUpcoming, onChanged, onConnectionRemoved }: CardProps) => {
  const confirm = useConfirm();
  const toast = useContext(ToastContext)?.toast;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { timezone } = appointment;
  const name = doctor ? doctorName(doctor) : UNKNOWN_DOCTOR_LABEL;
  const when = formatDateTime(appointment.startsAt, timezone);
  const reason = reasonOf(appointment);
  const past = !isUpcoming || appointment.status === "CANCELLED";

  const cancel = async () => {
    const yes = await confirm({
      title: "Cancel this appointment?",
      message: cancelQuestion(when, name),
      confirmLabel: "Cancel appointment",
      cancelLabel: "Keep it",
      destructive: true,
      icon: "alert",
    });
    if (!yes) return;
    setBusy(true);
    setError(null);
    const result = await cancelAppointment(appointment.id);
    setBusy(false);
    if (result.ok) {
      onChanged(result.value);
      toast?.({
        type: "success",
        message: "Appointment cancelled",
        text: "The practice is told, and we sent you an email.",
      });
      return;
    }
    setError(result.message);
    // Too late (or not cancellable online any more): the card says so and the
    // button goes, so the same refusal never comes twice (proposal P6).
    if (result.status === 409) onChanged({ ...appointment, canCancel: false });
  };

  const remove = async () => {
    const yes = await confirm({
      title: "Remove the connection?",
      message: REMOVE_CONNECTION_EXPLANATION,
      confirmLabel: "Remove connection",
      cancelLabel: "Keep it",
      destructive: true,
      icon: "alert",
    });
    if (!yes) return;
    setBusy(true);
    setError(null);
    const result = await removeConnection(appointment.id);
    setBusy(false);
    if (result.ok) {
      onConnectionRemoved();
      toast?.({
        type: "success",
        message: "Connection removed",
        text: "The appointments this practice entered are no longer listed here.",
      });
    } else setError(result.message);
  };

  const canCancel = appointment.canCancel && appointment.status === "BOOKED" && !appointment.linkedRecord;
  const details = [
    { key: "time", term: "Time", value: when },
    ...(reason ? [{ key: "reason", term: "Reason", value: reason }] : []),
    {
      key: "price",
      term: "Price",
      value: appointmentPrice(
        formatPrice(appointment.confirmedPrice),
        <PaymentStatusBadge status={appointment.paymentStatus} label={PAYMENT_LABELS[appointment.paymentStatus]} />
      ),
    },
    ...(appointment.patientNote ? [{ key: "note", term: "Your note", value: appointment.patientNote }] : []),
  ];

  return (
    <AppointmentCard
      aria-label={`Appointment with ${name}`}
      date={dateTileParts(appointment.startsAt, timezone)}
      title={name}
      practice={doctor ? [doctor.practice.name, doctor.practice.city].filter(Boolean).join(", ") : undefined}
      status={
        <AppointmentStatusBadge status={appointment.status} cancelledBy={appointment.cancelledBy} viewer="patient" />
      }
      details={details}
      past={past}
      note={footLine(appointment, doctor?.practice.phoneNumber, isUpcoming)}
      onCancel={
        appointment.linkedRecord ? () => void remove() : canCancel && isUpcoming ? () => void cancel() : undefined
      }
      cancelling={busy}
      labels={
        appointment.linkedRecord ? { cancel: REMOVE_CONNECTION_LABEL, cancelling: "Removing..." } : undefined
      }
    >
      {error && <Notice tone="error" role="alert" title={error} className="mt-4" />}
    </AppointmentCard>
  );
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-card-title m-0">
        {title}
      </h2>
      {children}
    </section>
  );
};

/**
 * "My appointments" (boards f04-01 to f04-05): the account's appointments,
 * upcoming first then past, each with the dentist and practice while they are
 * public ("Your dentist" otherwise). Upcoming bookings can be cancelled online
 * until the practice's deadline; appointments the practice entered in its
 * record of this account offer to remove the connection. Loading, empty and
 * a failed load each have their card.
 */
const MyAppointments = ({ now }: Props) => {
  const phone = useIsPhone();
  const Link = useLinkComponent();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PatientAppointmentsPage | null>(null);
  const [doctors, setDoctors] = useState<Map<string, PublicDoctor>>(new Map());
  const [error, setError] = useState<string | null>(null);
  // Bumped to load the list again (after a removed connection, or "Try again").
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetchMyAppointments(page).then(async (result) => {
      if (cancelled) return;
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(null);
      setData(result.value);
      const ids = result.value.items.map((item) => item.doctorId).filter((id): id is string => !!id);
      const found = await fetchDoctorsById(ids);
      if (!cancelled) setDoctors(found);
    });
    return () => {
      cancelled = true;
    };
  }, [page, reloads]);

  const size = phone ? "lg" : "md";
  let content: React.ReactNode;
  if (error)
    content = (
      <Notice
        tone="error"
        role="alert"
        title={LIST_FAILED}
        actions={
          <Button
            type="button"
            variant="secondary"
            size={phone ? "lg" : "sm"}
            onClick={() => {
              setError(null);
              setData(null);
              setReloads((count) => count + 1);
            }}
          >
            Try again
          </Button>
        }
      >
        {error}
      </Notice>
    );
  else if (!data)
    content = (
      <Card className="flex min-h-[160px] items-center justify-center" aria-busy="true">
        <LoaderInline>Loading your appointments...</LoaderInline>
      </Card>
    );
  else if (data.totalCount === 0)
    content = (
      <Card>
        <EmptyState
          icon="calendar"
          action={
            <ButtonLink as={Link} href="/doctors" icon="search" size={size} full={phone}>
              Find a dentist
            </ButtonLink>
          }
        >
          You have no appointments yet.
        </EmptyState>
      </Card>
    );
  else {
    const instant = (now ?? new Date()).getTime();
    const upcoming = data.items.filter((item) => Date.parse(item.startsAt) >= instant);
    const past = data.items.filter((item) => Date.parse(item.startsAt) < instant);
    const replace = (updated: PatientAppointment) =>
      setData((current) =>
        current && { ...current, items: current.items.map((item) => (item.id === updated.id ? updated : item)) }
      );
    const list = (items: PatientAppointment[], isUpcoming: boolean) =>
      items.map((appointment) => (
        <MyAppointmentCard
          key={appointment.id}
          appointment={appointment}
          doctor={appointment.doctorId ? doctors.get(appointment.doctorId) : undefined}
          isUpcoming={isUpcoming}
          onChanged={replace}
          onConnectionRemoved={() => {
            setPage(1);
            setReloads((count) => count + 1);
          }}
        />
      ));
    content = (
      <>
        {upcoming.length > 0 && <Section title="Upcoming">{list(upcoming, true)}</Section>}
        {past.length > 0 && <Section title="Past">{list(past, false)}</Section>}
        {data.totalPages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-4">
            <Button
              type="button"
              variant="secondary"
              icon="chevron-left"
              disabled={!data.hasPreviousPage}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <p className="text-ui text-text-muted m-0">
              Page {data.currentPage} of {data.totalPages}
            </p>
            <Button type="button" variant="secondary" disabled={!data.hasNextPage} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </nav>
        )}
      </>
    );
  }

  return (
    <PatientShellPage width="reading" className="gap-6 desktop:gap-8">
      <h1 className={cx(phone ? "text-section-phone" : "text-section", "m-0")}>My appointments</h1>
      {content}
    </PatientShellPage>
  );
};

export default MyAppointments;
