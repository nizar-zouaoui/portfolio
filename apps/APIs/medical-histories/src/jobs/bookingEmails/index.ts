/**
 * The booking emails job (email step 4, criteria C54, C55, C57): hands the
 * owed notices and the due reminders to the notifications API.
 *
 * It runs in this API's process, across practices (a system job), but every
 * email is built from its own appointment only: the recipient is the
 * appointment's own patient account (`patientUserId`), its own doctor
 * (`doctorId`) or the account linked to its own medical history, looked up
 * with the appointment's own `practiceId`; the time zone is that practice's.
 * Nothing of another appointment or practice is read while building one.
 * The patient's emails also carry the practice's name and the doctor's name
 * when the practices API gives them for the appointment's own practice and
 * doctor (getNames); without them the email goes anyway.
 *
 * Claim: one atomic findOneAndUpdate takes an appointment whose lease is free
 * (none, or run out) and sets `mail.leaseOwner` (this instance) and
 * `mail.leaseUntil`. Two instances never work on the same appointment at the
 * same moment; every later write is conditional on still holding the lease.
 *
 * Owed notices (`mail.owed`, due at `mail.dueAt`): each is queued with
 * queueEmail("medical-histories", ...) under a deterministic idempotency key
 * (the kind, the appointment id, and the start time for a move or the time of
 * the cancellation), so queueing again after a crash or a lost answer never
 * makes a second email. A notice that no longer applies is dropped without an
 * email: the start has passed (never an email about a past event), a booking
 * notice of an appointment cancelled meanwhile, a cancellation of one booked
 * again. The done kinds are removed only if no event wrote meanwhile
 * (`mail.version`); otherwise they stay and are queued again on the next pass
 * under the same keys (the notifications API answers the existing email).
 * A failed queueing keeps the rest owed and pushes `mail.dueAt` back by a
 * growing delay.
 *
 * Reminders: a BOOKED appointment whose start is inside the window (and not
 * past) and whose reminder for THAT start was not handled
 * (`mail.reminderFor` differs from `startsAt`) gets one reminder: to the
 * booking account for an online booking, to the account linked to its
 * medical history for one the practice made (A30); with no such account it
 * is marked handled without an email. Marking is conditional on the start
 * and the status being unchanged, so a move meanwhile is reminded for the
 * new start.
 *
 * Loop: runs when kicked and otherwise every pollIntervalMs. `stop()` lets
 * the current appointment finish, then stops.
 */
import { APPOINTMENT_NOTICE, CANCELLED_BY } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_SOURCE, APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import type { QueueEmailBody, TemplateData } from "@nizar-repo/notifications-sdk/contract";
import { BookingEmailsConfig, reminderWindowMs } from "config";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import { randomUUID } from "node:crypto";
import { getBookingSettings } from "services/availability";
import type { EmailNames } from "services/practicesApi";

/** The notifications API's templates this job queues. */
export const BOOKING_EMAIL_TEMPLATES = {
  BOOKED_PATIENT: "booking-confirmed",
  BOOKED_DOCTOR: "booking-received",
  CANCELLED_PATIENT: "booking-cancelled",
  CANCELLED_DOCTOR: "booking-cancelled-by-patient",
  MOVED_PATIENT: "booking-moved",
  REMINDER: "appointment-reminder",
} as const;

/** How the job queues one email (queueEmail("medical-histories", body) in production). */
export type QueueBookingEmail = (body: QueueEmailBody<TemplateData>) => Promise<unknown>;

export type BookingEmailsJobDependencies = {
  config: BookingEmailsConfig;
  queue: QueueBookingEmail;
  /** The clock (tests move it). */
  now?: () => Date;
  onError?: (error: unknown) => void;
  /** Identifies this instance's leases; random by default. */
  jobId?: string;
  /**
   * The practice's and the doctor's names for the patient's emails, by the
   * appointment's own practice and doctor (services/practicesApi, cached, in
   * production). Never throws; no names when absent.
   */
  getNames?: (practiceId: string, doctorId?: string) => Promise<EmailNames>;
};

export type BookingEmailsJob = {
  readonly id: string;
  /** Starts the loop: a pass now, then one every pollIntervalMs. */
  start: () => void;
  /** Runs a pass as soon as possible (when started): an event just made a notice owed. */
  kick: () => void;
  /** Stops the loop; resolves once the current pass has finished. */
  stop: () => Promise<void>;
  /** One pass over the due notices, then the due reminders; resolves with how many appointments were handled. */
  runOnce: () => Promise<number>;
};

/** At most this many appointments per pass, so a long backlog never starves the event loop. */
const MAX_APPOINTMENTS_PER_PASS = 100;

/** The delay before the attempt after `attempts` failed ones. */
export const retryDelayMs = (config: BookingEmailsConfig, attempts: number) =>
  Math.min(config.retryBaseDelayMs * 2 ** Math.max(0, attempts - 1), config.retryMaxDelayMs);

/** What the job reads of an appointment (never the notes, acts or prices). */
const JOB_FIELDS = {
  practiceId: 1,
  doctorId: 1,
  patientUserId: 1,
  "patientSnapshot.fullName": 1,
  medicalHistoryId: 1,
  startsAt: 1,
  status: 1,
  source: 1,
  cancelledBy: 1,
  cancelledAt: 1,
  mail: 1,
} as const;

type JobAppointment = {
  _id: Types.ObjectId;
  practiceId: string;
  doctorId?: string;
  patientUserId?: string;
  patientSnapshot?: { fullName?: string };
  medicalHistoryId?: string;
  startsAt: Date;
  status: APPOINTMENT_STATUS;
  source: APPOINTMENT_SOURCE;
  cancelledBy?: CANCELLED_BY;
  cancelledAt?: Date;
  mail?: {
    owed?: APPOINTMENT_NOTICE[];
    version?: number;
    attempts?: number;
  };
};

const iso = (value: Date) => new Date(value).toISOString();

type Planned = { kind: APPOINTMENT_NOTICE; body: QueueEmailBody<TemplateData> | null };

/**
 * The email a notice becomes, or null when it no longer applies (it is then
 * dropped). Built from this appointment and its own practice's time zone only.
 */
const planNotice = (
  kind: APPOINTMENT_NOTICE,
  appointment: JobAppointment,
  timeZone: string,
  now: Date,
  names: EmailNames = {}
): QueueEmailBody<TemplateData> | null => {
  const startsAt = new Date(appointment.startsAt);
  // Never an email about something that has already begun.
  if (startsAt.getTime() <= now.getTime()) return null;
  if (appointment.source !== APPOINTMENT_SOURCE.ONLINE) return null;
  const id = appointment._id.toString();
  const when = { startsAt: iso(startsAt), timeZone };
  // The patient's emails say with whom and where, when the names are known.
  const forPatient = { ...when, ...names };
  const booked = appointment.status === APPOINTMENT_STATUS.BOOKED;
  const cancelled = appointment.status === APPOINTMENT_STATUS.CANCELLED;
  const patient = appointment.patientUserId;
  const doctor = appointment.doctorId;
  const patientName = appointment.patientSnapshot?.fullName?.trim();
  const notAfter = iso(startsAt);

  switch (kind) {
    case APPOINTMENT_NOTICE.BOOKED_PATIENT:
      if (!booked || !patient) return null;
      return {
        template: BOOKING_EMAIL_TEMPLATES.BOOKED_PATIENT,
        to: { userId: patient },
        data: forPatient,
        idempotencyKey: `${kind}:${id}`,
        notAfter,
      };
    case APPOINTMENT_NOTICE.BOOKED_DOCTOR:
      if (!booked || !doctor || !patientName) return null;
      return {
        template: BOOKING_EMAIL_TEMPLATES.BOOKED_DOCTOR,
        to: { userId: doctor },
        data: { ...when, patientName },
        idempotencyKey: `${kind}:${id}`,
        notAfter,
      };
    case APPOINTMENT_NOTICE.MOVED_PATIENT:
      if (!booked || !patient) return null;
      return {
        template: BOOKING_EMAIL_TEMPLATES.MOVED_PATIENT,
        to: { userId: patient },
        data: forPatient,
        idempotencyKey: `${kind}:${id}:${iso(startsAt)}`,
        notAfter,
      };
    case APPOINTMENT_NOTICE.CANCELLED_PATIENT:
      if (!cancelled || !patient || !appointment.cancelledAt) return null;
      return {
        template: BOOKING_EMAIL_TEMPLATES.CANCELLED_PATIENT,
        to: { userId: patient },
        data: {
          ...forPatient,
          cancelledBy: appointment.cancelledBy === CANCELLED_BY.PATIENT ? "patient" : "practice",
        },
        idempotencyKey: `${kind}:${id}:${iso(appointment.cancelledAt)}`,
        // Telling someone after the start that it was cancelled helps nobody.
        notAfter,
      };
    case APPOINTMENT_NOTICE.CANCELLED_DOCTOR:
      if (
        !cancelled ||
        appointment.cancelledBy !== CANCELLED_BY.PATIENT ||
        !doctor ||
        !patientName ||
        !appointment.cancelledAt
      )
        return null;
      return {
        template: BOOKING_EMAIL_TEMPLATES.CANCELLED_DOCTOR,
        to: { userId: doctor },
        data: { ...when, patientName },
        idempotencyKey: `${kind}:${id}:${iso(appointment.cancelledAt)}`,
        notAfter,
      };
    default:
      return null;
  }
};

/**
 * The account a reminder goes to: the booking account of an online booking;
 * for an appointment the practice made, the account linked to its medical
 * history IN ITS OWN PRACTICE (A30); null when there is none.
 */
const reminderRecipient = async (appointment: JobAppointment) => {
  if (appointment.source === APPOINTMENT_SOURCE.ONLINE) return appointment.patientUserId ?? null;
  if (!appointment.medicalHistoryId) return null;
  const history = await MedicalHistories.findOne(
    { _id: appointment.medicalHistoryId, practiceId: appointment.practiceId },
    { linkedUserId: 1 }
  ).lean();
  return typeof history?.linkedUserId === "string" ? history.linkedUserId : null;
};

export const createBookingEmailsJob = ({
  config,
  queue,
  now = () => new Date(),
  onError = () => undefined,
  jobId = randomUUID(),
  getNames = async () => ({}),
}: BookingEmailsJobDependencies): BookingEmailsJob => {
  /** Never fails an email: no names on any error. */
  const namesOf = (appointment: JobAppointment) =>
    getNames(appointment.practiceId, appointment.doctorId).catch(() => ({}) as EmailNames);
  let running = false;
  let stopped = false;
  let runAgain = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: Promise<unknown> | undefined;

  const leaseFree = (at: Date) => ({
    $or: [{ "mail.leaseUntil": { $exists: false } }, { "mail.leaseUntil": { $lte: at } }],
  });
  const takeLease = (at: Date) => ({
    $set: { "mail.leaseOwner": jobId, "mail.leaseUntil": new Date(at.getTime() + config.leaseMs) },
  });
  const held = (appointment: JobAppointment) => ({
    _id: appointment._id,
    "mail.leaseOwner": jobId,
  });
  const LEASE_FIELDS = { "mail.leaseOwner": "", "mail.leaseUntil": "" } as const;
  const release = (appointment: JobAppointment) =>
    Appointments.updateOne(held(appointment), { $unset: LEASE_FIELDS });

  /** An appointment whose owed notices are due, under this instance's lease. */
  const claimOwed = (at: Date) =>
    Appointments.findOneAndUpdate(
      { "mail.dueAt": { $lte: at }, ...leaseFree(at) },
      takeLease(at),
      { sort: { "mail.dueAt": 1 }, returnDocument: "after", projection: JOB_FIELDS }
    ).lean<JobAppointment>();

  /** A BOOKED appointment due a reminder for its current start, under this instance's lease. */
  const claimReminder = (at: Date) =>
    Appointments.findOneAndUpdate(
      {
        status: APPOINTMENT_STATUS.BOOKED,
        startsAt: { $gt: at, $lte: new Date(at.getTime() + reminderWindowMs(config)) },
        $expr: { $ne: ["$mail.reminderFor", "$startsAt"] },
        $and: [
          leaseFree(at),
          {
            $or: [
              { "mail.reminderRetryAt": { $exists: false } },
              { "mail.reminderRetryAt": { $lte: at } },
            ],
          },
        ],
      },
      takeLease(at),
      { sort: { startsAt: 1 }, returnDocument: "after", projection: JOB_FIELDS }
    ).lean<JobAppointment>();

  const handleOwed = async (appointment: JobAppointment) => {
    const at = now();
    const owed = [...new Set(appointment.mail?.owed ?? [])];
    const version = appointment.mail?.version ?? 0;
    const attempts = appointment.mail?.attempts ?? 0;
    const settings = await getBookingSettings(appointment.practiceId);
    const patientKinds = [
      APPOINTMENT_NOTICE.BOOKED_PATIENT,
      APPOINTMENT_NOTICE.CANCELLED_PATIENT,
      APPOINTMENT_NOTICE.MOVED_PATIENT,
    ];
    const names = owed.some((kind) => patientKinds.includes(kind)) ? await namesOf(appointment) : {};
    const planned: Planned[] = owed.map((kind) => ({
      kind,
      body: planNotice(kind, appointment, settings.timezone, at, names),
    }));

    const done: APPOINTMENT_NOTICE[] = [];
    let failed = false;
    for (const { kind, body } of planned) {
      if (body) {
        try {
          await queue(body);
        } catch (error) {
          onError(error);
          failed = true;
          break;
        }
      }
      done.push(kind);
    }

    const remaining = owed.filter((kind) => !done.includes(kind));
    const retryAt = new Date(at.getTime() + retryDelayMs(config, attempts + 1));
    const result = await Appointments.updateOne(
      { ...held(appointment), "mail.version": version },
      remaining.length > 0
        ? {
            $set: {
              "mail.owed": remaining,
              "mail.dueAt": failed ? retryAt : at,
              "mail.attempts": failed ? attempts + 1 : 0,
            },
            $unset: LEASE_FIELDS,
          }
        : {
            $set: { "mail.attempts": 0 },
            $unset: { ...LEASE_FIELDS, "mail.owed": "", "mail.dueAt": "" },
          }
    );
    // An event wrote meanwhile: nothing is removed; the next pass queues the
    // done ones again under the same keys (no second email).
    if (result.matchedCount === 0) await release(appointment);
  };

  const handleReminder = async (appointment: JobAppointment) => {
    const at = now();
    const startsAt = new Date(appointment.startsAt);
    const unchanged = {
      ...held(appointment),
      startsAt,
      status: APPOINTMENT_STATUS.BOOKED,
    };
    const handled = () =>
      Appointments.updateOne(unchanged, {
        $set: { "mail.reminderFor": startsAt },
        $unset: { ...LEASE_FIELDS, "mail.reminderRetryAt": "" },
      });

    const recipient = await reminderRecipient(appointment);
    if (!recipient) {
      // No account to remind (a practice-made appointment on a record not
      // linked to an account): handled, nothing sent.
      if ((await handled()).matchedCount === 0) await release(appointment);
      return;
    }
    const settings = await getBookingSettings(appointment.practiceId);
    const names = await namesOf(appointment);
    try {
      await queue({
        template: BOOKING_EMAIL_TEMPLATES.REMINDER,
        to: { userId: recipient },
        data: { startsAt: iso(startsAt), timeZone: settings.timezone, ...names },
        idempotencyKey: `reminder:${appointment._id.toString()}:${iso(startsAt)}`,
        notAfter: iso(startsAt),
      });
    } catch (error) {
      onError(error);
      const attempts = (appointment.mail?.attempts ?? 0) + 1;
      await Appointments.updateOne(held(appointment), {
        $set: {
          "mail.reminderRetryAt": new Date(at.getTime() + retryDelayMs(config, attempts)),
          "mail.attempts": attempts,
        },
        $unset: LEASE_FIELDS,
      });
      return;
    }
    if ((await handled()).matchedCount === 0) await release(appointment);
  };

  const pass = async (
    claim: (at: Date) => Promise<JobAppointment | null>,
    handle: (appointment: JobAppointment) => Promise<void>,
    budget: number
  ) => {
    let handled = 0;
    while (!stopped && handled < budget) {
      const appointment = await claim(now());
      if (!appointment) break;
      handled += 1;
      try {
        await handle(appointment);
      } catch (error) {
        // A database error mid-way: the lease runs out and the appointment
        // is taken again later.
        onError(error);
      }
    }
    return handled;
  };

  const runOnce = async () => {
    const owed = await pass(claimOwed, handleOwed, MAX_APPOINTMENTS_PER_PASS);
    const reminders = await pass(claimReminder, handleReminder, MAX_APPOINTMENTS_PER_PASS);
    if (owed === MAX_APPOINTMENTS_PER_PASS || reminders === MAX_APPOINTMENTS_PER_PASS)
      runAgain = true;
    return owed + reminders;
  };

  const schedule = (delayMs: number) => {
    clearTimeout(timer);
    timer = setTimeout(tick, delayMs);
  };

  function tick() {
    if (!running) return;
    if (active) {
      runAgain = true;
      return;
    }
    runAgain = false;
    active = runOnce()
      .catch(onError)
      .finally(() => {
        active = undefined;
        if (running) schedule(runAgain ? 0 : config.pollIntervalMs);
      });
  }

  return {
    id: jobId,
    start: () => {
      if (running) return;
      running = true;
      stopped = false;
      schedule(0);
    },
    kick: () => {
      if (!running) return;
      if (active) runAgain = true;
      else schedule(0);
    },
    stop: async () => {
      running = false;
      stopped = true;
      clearTimeout(timer);
      await active;
    },
    runOnce,
  };
};
