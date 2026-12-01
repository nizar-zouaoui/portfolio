"use client";
import { useEffect, useState } from "react";

import { AppointmentStatusBadge, Button, PaymentStatusBadge } from "@nizar-repo/ui";

import Link from "next/link";

import {
  formatDateTime,
  formatPrice,
  PatientAppointment,
  PatientAppointmentsPage,
  PAYMENT_LABELS,
  zoneLabel,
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
/** The mark of an appointment that comes from the practice's patient record. */
export const FROM_RECORD_LABEL = "From your record at this practice";
export const REMOVE_CONNECTION_LABEL = "Remove my connection to this practice";
export const REMOVE_CONNECTION_EXPLANATION =
  "The practice connected your account to your patient record there, so you see the appointments it entered. If you remove the connection, those appointments disappear from this list. Your own online bookings stay, and the practice keeps your record.";

type Props = { now?: Date };

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
    <dd className="text-gray-900 dark:text-white">{children}</dd>
  </div>
);

const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;

/** The connection to a practice's record, and its removal with a confirmation. */
const ConnectionNotice = ({
  appointmentId,
  onRemoved,
}: {
  appointmentId: string;
  onRemoved: () => void;
}) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const result = await removeConnection(appointmentId);
    setBusy(false);
    if (result.ok) {
      setConfirming(false);
      onRemoved();
    } else setError(result.message);
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-primary-700 dark:text-primary-300">{FROM_RECORD_LABEL}</p>
      {!confirming && (
        <Button variant="outline" onClick={() => setConfirming(true)}>
          {REMOVE_CONNECTION_LABEL}
        </Button>
      )}
      {confirming && (
        <div role="group" aria-label="Confirm removing the connection" className="space-y-2">
          <p className="text-gray-900 dark:text-white">{REMOVE_CONNECTION_EXPLANATION}</p>
          <div className="flex gap-3">
            <Button variant="primary" disabled={busy} onClick={() => void remove()}>
              {busy ? "Removing..." : "Yes, remove the connection"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          {error}
        </p>
      )}
    </div>
  );
};

const AppointmentCard = ({
  appointment,
  doctor,
  isUpcoming,
  onCancelled,
  onConnectionRemoved,
}: {
  appointment: PatientAppointment;
  doctor: PublicDoctor | undefined;
  isUpcoming: boolean;
  onCancelled: (updated: PatientAppointment) => void;
  onConnectionRemoved: () => void;
}) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { timezone } = appointment;
  const name = doctor ? doctorName(doctor) : UNKNOWN_DOCTOR_LABEL;
  const phone = doctor?.practice.phoneNumber;
  // The names and prices the appointment was made with, as the API stores
  // them (never the acts as they are now).
  const acts = appointment.acts.filter((act) => act.name);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const result = await cancelAppointment(appointment.id);
    setBusy(false);
    setConfirming(false);
    if (result.ok) onCancelled(result.value);
    else setError(result.message);
  };

  return (
    <article aria-label={`Appointment with ${name}`} className="unified-card p-6 space-y-4">
      <header>
        <h3 className="subsection-title">{name}</h3>
        {doctor && (
          <p className="text-gray-700 dark:text-gray-300">
            {doctor.practice.name}
            {phone && (
              <>
                {" · "}
                <a href={telHref(phone)} className="text-primary-600 dark:text-primary-400">
                  {phone}
                </a>
              </>
            )}
          </p>
        )}
      </header>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Detail label="Time">
          {formatDateTime(appointment.startsAt, timezone)}
          <span className="block text-sm text-gray-600 dark:text-gray-400">
            {zoneLabel(timezone, new Date(appointment.startsAt))}
          </span>
        </Detail>
        {acts.length > 0 && (
          <Detail label="Reason">
            {acts.map((act, index) => (
              <span key={index} className="block">
                <span>{act.name}</span>{" "}
                <span className="text-sm text-gray-600 dark:text-gray-400">{formatPrice(act.price)}</span>
              </span>
            ))}
          </Detail>
        )}
        <Detail label="Status">
          <AppointmentStatusBadge
            status={appointment.status}
            cancelledBy={appointment.cancelledBy}
            viewer="patient"
          />
        </Detail>
        <Detail label="Price">
          <span className="flex flex-wrap items-center gap-2">
            {formatPrice(appointment.confirmedPrice)}
            <PaymentStatusBadge
              status={appointment.paymentStatus}
              label={PAYMENT_LABELS[appointment.paymentStatus]}
            />
          </span>
        </Detail>
        {appointment.patientNote && <Detail label="Your note">{appointment.patientNote}</Detail>}
      </dl>

      {appointment.canCancel && !confirming && (
        <Button variant="outline" onClick={() => setConfirming(true)}>
          Cancel appointment
        </Button>
      )}
      {appointment.canCancel && confirming && (
        <div role="group" aria-label="Confirm the cancellation" className="space-y-2">
          <p className="text-gray-900 dark:text-white">Cancel this appointment? The time is freed for others.</p>
          <div className="flex gap-3">
            <Button variant="primary" disabled={busy} onClick={() => void cancel()}>
              {busy ? "Cancelling..." : "Yes, cancel it"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </div>
      )}
      {!appointment.canCancel && isUpcoming && appointment.status === "BOOKED" && (
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {appointment.cancelUntil
            ? `Cancelling online was possible until ${formatDateTime(appointment.cancelUntil, timezone)}. `
            : ""}
          To cancel now, call the practice{phone ? ` on ${phone}` : ""}.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          {error}
        </p>
      )}
      {appointment.linkedRecord && (
        <ConnectionNotice appointmentId={appointment.id} onRemoved={onConnectionRemoved} />
      )}
    </article>
  );
};

/**
 * "My appointments": the account's appointments, upcoming first (soonest
 * first) then past, each with the doctor and practice when they are still
 * public ("Your dentist" otherwise), the reason, the time in the practice's
 * time zone, the status, the price and the payment. Upcoming bookings can be
 * cancelled online until the practice's deadline. Appointments the practice
 * entered in its record of this account are marked "From your record at
 * this practice", with "Remove my connection to this practice".
 */
const MyAppointments = ({ now }: Props) => {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PatientAppointmentsPage | null>(null);
  const [doctors, setDoctors] = useState<Map<string, PublicDoctor>>(new Map());
  const [error, setError] = useState<string | null>(null);
  // Bumped after the connection to a practice was removed: reloads the list.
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

  if (error)
    return (
      <p role="alert" className="text-error-600 dark:text-error-400">
        Your appointments could not be loaded: {error}
      </p>
    );
  if (!data) return <p>Loading your appointments...</p>;
  if (data.totalCount === 0)
    return (
      <div className="unified-card p-8 space-y-4">
        <p className="text-gray-900 dark:text-white">You have no appointments yet.</p>
        <Link href="/doctors" className="text-primary-600 dark:text-primary-400 font-medium">
          Find a dentist
        </Link>
      </div>
    );

  const instant = (now ?? new Date()).getTime();
  const upcoming = data.items.filter((item) => Date.parse(item.startsAt) >= instant);
  const past = data.items.filter((item) => Date.parse(item.startsAt) < instant);
  const replace = (updated: PatientAppointment) =>
    setData({
      ...data,
      items: data.items.map((item) => (item.id === updated.id ? updated : item)),
    });

  const list = (items: PatientAppointment[], isUpcoming: boolean) =>
    items.map((appointment) => (
      <AppointmentCard
        key={appointment.id}
        appointment={appointment}
        doctor={appointment.doctorId ? doctors.get(appointment.doctorId) : undefined}
        isUpcoming={isUpcoming}
        onCancelled={replace}
        onConnectionRemoved={() => {
          setPage(1);
          setReloads((count) => count + 1);
        }}
      />
    ));

  return (
    <div className="space-y-10">
      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming-heading" className="space-y-4">
          <h2 id="upcoming-heading" className="section-title">
            Upcoming
          </h2>
          {list(upcoming, true)}
        </section>
      )}
      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="space-y-4">
          <h2 id="past-heading" className="section-title">
            Past
          </h2>
          {list(past, false)}
        </section>
      )}
      {data.totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between">
          <Button variant="outline" disabled={!data.hasPreviousPage} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {data.currentPage} of {data.totalPages}
          </span>
          <Button variant="outline" disabled={!data.hasNextPage} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
};

export default MyAppointments;
