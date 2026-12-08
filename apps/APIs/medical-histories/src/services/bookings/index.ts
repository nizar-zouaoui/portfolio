/**
 * Online booking by patients (build step 5b).
 *
 * Booking (POST /bookings), as the account in the token, never a practice:
 * 1. the doctor is resolved exactly as the public slot routes do
 *    (services/publicBooking bookableDoctor: stored hours, online booking on,
 *    practice not suspended; otherwise the same 404 "Booking not available");
 * 2. the act must be a bookable act of that practice (the same 404);
 * 3. the account may hold at most ONLINE_BOOKING_LIMITS.MAX_UPCOMING_PER_ACCOUNT
 *    upcoming BOOKED online bookings (409);
 * 3b. the account may have made at most ONLINE_BOOKING_LIMITS.MAX_MADE_PER_DAY_PER_ACCOUNT
 *    online bookings in the last 24 hours, cancelled ones included (409), so
 *    booking and cancelling in a loop is not a way to flood a mailbox;
 * 4. the free slots of that act on the local date of `startsAt` are computed
 *    again (computeFreeSlots: hours, start times stepped by the act's
 *    duration, closed days, notice, horizon, BOOKED appointments) and `startsAt` must be one of them (409 "This time
 *    is no longer available", whatever the reason);
 * 5. the appointment is inserted with the 5-minute units it occupies; the
 *    unique partial index ONLINE_BOOKING_SLOTS_INDEX refuses a second BOOKED
 *    online booking of the doctor on any shared unit, so of two racing
 *    bookings only one is stored (the other gets the same 409);
 * 6. both per-account limits are counted again after the insert, so racing
 *    bookings of one account can never leave more than a limit stored.
 *
 * Every answer to the patient is built by `toPatientAppointment` from an
 * explicit allow-list (PATIENT_APPOINTMENT_KEYS).
 *
 * Linked records (build step 6a): when the account is linked to a medical
 * history of the doctor's practice, a new booking goes into that history at
 * once (looked up after the insert, so a link made while booking is never
 * missed). GET /bookings/mine also lists the appointments the practice
 * entered in a history linked to the account, through the same allow-list,
 * marked `linkedRecord: true`; they are never cancellable by the patient.
 */
import {
  APPOINTMENT_NOTICE,
  CANCELLED_BY,
  IBookingSettings,
  LeanAppointmentDocument,
  ONLINE_BOOKING_LIMITS,
  PatientAppointment,
  PatientAppointmentsPage,
  PatientDetails,
  PracticeOnlineAppointment,
  PracticeOnlineAppointmentsPage,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { paginationStages } from "@nizar-repo/shared-types/pagination";
import createHttpError from "http-errors";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { isValidObjectId, PipelineStage } from "mongoose";
import { getBookingSettings } from "services/availability";
import { newAppointmentMail, noticesWritten, patientCancellationUpdate } from "services/bookingNotices";
import { fileNewBooking, linkedHistoriesOf } from "services/links";
import { bookableAct, bookableDoctor, freeSlotsOf } from "services/publicBooking";

import { withLegacyActValues } from "helpers/actSnapshots";
import logger from "helpers/logger";
import { localDateOf, occupiedSlotStarts, SlotInputError } from "helpers/slots";

export const NO_LONGER_AVAILABLE_MESSAGE = "This time is no longer available";
export const TOO_MANY_BOOKINGS_MESSAGE = `You already have ${ONLINE_BOOKING_LIMITS.MAX_UPCOMING_PER_ACCOUNT} upcoming online bookings. Cancel one to book another time.`;
export const TOO_MANY_RECENT_BOOKINGS_MESSAGE = `You have already made ${ONLINE_BOOKING_LIMITS.MAX_MADE_PER_DAY_PER_ACCOUNT} online bookings in the last 24 hours. Please try again later, or call the practice.`;
export const TOO_LATE_TO_CANCEL_MESSAGE =
  "It is too late to cancel online. Please call the practice.";
export const NOT_CANCELLABLE_MESSAGE =
  "This appointment cannot be cancelled online. Please call the practice.";
export const APPOINTMENT_NOT_FOUND_MESSAGE = "Appointment not found";

const noLongerAvailable = () => createHttpError(409, NO_LONGER_AVAILABLE_MESSAGE);

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const DUPLICATE_KEY = 11000;

/**
 * A new booking's notices wait this long before the job may send them, so a
 * booking removed again by the per-account limit check below is never
 * mailed; the hold is lifted as soon as the booking is final.
 */
export const NEW_BOOKING_NOTICE_HOLD_MS = 30_000;

export const isDuplicateKeyError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: unknown }).code === DUPLICATE_KEY;

type Caller = { userId: string; email: string };

type StoredAppointment = Pick<
  LeanAppointmentDocument,
  | "_id"
  | "startsAt"
  | "endsAt"
  | "status"
  | "source"
  | "doctorId"
  | "acts"
  | "confirmedPrice"
  | "paymentStatus"
  | "patientNote"
  | "cancelledBy"
  | "cancelledAt"
  | "practiceId"
>;

/** A stored appointment as GET /bookings/mine reads it. */
type ListedAppointment = StoredAppointment & { _linkedRecord?: boolean };

const iso = (value: Date | string | undefined | null) =>
  value === undefined || value === null ? null : new Date(value).toISOString();

/**
 * The patient's view of an appointment: exactly PATIENT_APPOINTMENT_KEYS,
 * each built here from the stored fields it is allowed to show. Never the
 * doctor's notes, the practice, the medical history, the patient snapshot,
 * act ids or the slot units. `linkedRecord` is true for an appointment the
 * practice entered, seen through a link (GET /bookings/mine). Only a BOOKED
 * online booking has a cancellation deadline.
 */
export const toPatientAppointment = (
  stored: StoredAppointment,
  settings: Pick<IBookingSettings, "timezone" | "cancellationDeadlineHours">,
  now: Date,
  linkedRecord = false
): PatientAppointment => {
  const startsAt = new Date(stored.startsAt);
  const booked = stored.status === APPOINTMENT_STATUS.BOOKED;
  const cancelUntil =
    booked && stored.source === APPOINTMENT_SOURCE.ONLINE
      ? new Date(startsAt.getTime() - settings.cancellationDeadlineHours * HOUR)
      : null;
  return {
    id: stored._id.toString(),
    startsAt: startsAt.toISOString(),
    endsAt: new Date(stored.endsAt).toISOString(),
    status: stored.status,
    source: stored.source,
    doctorId: typeof stored.doctorId === "string" ? stored.doctorId : null,
    acts: (stored.acts ?? []).map((act) => ({
      name: typeof act.name === "string" ? act.name : "",
      price: typeof act.price === "number" ? act.price : 0,
    })),
    confirmedPrice: stored.confirmedPrice,
    paymentStatus: stored.paymentStatus ?? PAYMENT_STATUS.PENDING,
    patientNote: typeof stored.patientNote === "string" ? stored.patientNote : null,
    cancelledBy: stored.cancelledBy ?? null,
    cancelledAt: iso(stored.cancelledAt),
    canCancel:
      booked &&
      stored.source === APPOINTMENT_SOURCE.ONLINE &&
      cancelUntil !== null &&
      now.getTime() <= cancelUntil.getTime(),
    cancelUntil: iso(cancelUntil),
    timezone: settings.timezone,
    linkedRecord,
  };
};

/** The upcoming BOOKED online bookings of an account. */
const upcomingCount = (userId: string, now: Date) =>
  Appointments.countDocuments({
    patientUserId: userId,
    source: APPOINTMENT_SOURCE.ONLINE,
    status: APPOINTMENT_STATUS.BOOKED,
    startsAt: { $gt: now },
  });

/**
 * The online bookings an account made in the 24 hours before `now`, whatever
 * became of them (cancelled ones count). Read through the account's own
 * index (patientUserId first), so only that account's appointments are
 * looked at.
 */
const madeRecentlyCount = (userId: string, now: Date) =>
  Appointments.countDocuments({
    patientUserId: userId,
    source: APPOINTMENT_SOURCE.ONLINE,
    createdAt: { $gt: new Date(now.getTime() - DAY) },
  });

const MAX_MADE = ONLINE_BOOKING_LIMITS.MAX_MADE_PER_DAY_PER_ACCOUNT;

export type BookingInput = {
  doctorId: string;
  actId: string;
  startsAt: string;
  patient: PatientDetails;
  patientNote?: string | null;
};

export const createBooking = async (
  caller: Caller,
  input: BookingInput,
  now: Date = new Date()
): Promise<PatientAppointment> => {
  const doctor = await bookableDoctor(input.doctorId);
  const act = await bookableAct(doctor.practiceId, input.actId);
  const { settings } = doctor;

  if ((await upcomingCount(caller.userId, now)) >= ONLINE_BOOKING_LIMITS.MAX_UPCOMING_PER_ACCOUNT)
    throw createHttpError(409, TOO_MANY_BOOKINGS_MESSAGE);
  if ((await madeRecentlyCount(caller.userId, now)) >= MAX_MADE)
    throw createHttpError(409, TOO_MANY_RECENT_BOOKINGS_MESSAGE);

  // Outside [now - 1 day, now + horizon + 1 day] nothing can be free; this
  // also keeps absurd dates away from the computation.
  const startsAt = new Date(input.startsAt);
  const start = startsAt.getTime();
  if (start < now.getTime() - DAY || start > now.getTime() + (settings.horizonDays + 1) * DAY)
    throw noLongerAvailable();

  let free: string[];
  try {
    free = await freeSlotsOf(doctor, {
      doctorId: input.doctorId,
      durationMinutes: act.durationMinutes,
      fromDate: localDateOf(startsAt, settings.timezone),
      days: 1,
      now,
    });
  } catch (error) {
    if (error instanceof SlotInputError) {
      logger.warn(`Booking with doctor ${input.doctorId} refused: ${error.message}`);
      throw noLongerAvailable();
    }
    throw error;
  }
  if (!free.includes(startsAt.toISOString())) throw noLongerAvailable();

  const endsAt = new Date(start + act.durationMinutes * MINUTE);
  const slots = occupiedSlotStarts(startsAt, endsAt);
  const note = typeof input.patientNote === "string" ? input.patientNote.trim() : "";

  let created;
  try {
    created = await Appointments.create({
      practiceId: doctor.practiceId,
      doctorId: input.doctorId,
      patientUserId: caller.userId,
      patientSnapshot: {
        fullName: input.patient.fullName,
        birthDate: input.patient.birthDate,
        phoneNumber: input.patient.phoneNumber,
        email: caller.email,
      },
      startsAt,
      endsAt,
      status: APPOINTMENT_STATUS.BOOKED,
      source: APPOINTMENT_SOURCE.ONLINE,
      reasonActId: act.id,
      acts: [{ id: act.id, name: act.name, price: act.price }],
      confirmedPrice: act.price,
      paymentStatus: PAYMENT_STATUS.PENDING,
      ...(note && { patientNote: note }),
      slots,
      // The confirmation to the patient and the notice to the doctor, owed
      // in this same insert (email step 4).
      mail: newAppointmentMail(
        [APPOINTMENT_NOTICE.BOOKED_PATIENT, APPOINTMENT_NOTICE.BOOKED_DOCTOR],
        { startsAt, now, dueAt: new Date(now.getTime() + NEW_BOOKING_NOTICE_HOLD_MS) }
      ),
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw noLongerAvailable();
    throw error;
  }

  // Racing bookings of one account may all have passed the first count.
  if ((await upcomingCount(caller.userId, now)) > ONLINE_BOOKING_LIMITS.MAX_UPCOMING_PER_ACCOUNT) {
    await Appointments.deleteOne({ _id: created._id });
    throw createHttpError(409, TOO_MANY_BOOKINGS_MESSAGE);
  }
  if ((await madeRecentlyCount(caller.userId, now)) > MAX_MADE) {
    await Appointments.deleteOne({ _id: created._id });
    throw createHttpError(409, TOO_MANY_RECENT_BOOKINGS_MESSAGE);
  }

  // The booking is final: its notices are due now. Should this write be
  // lost, they still go out once the hold has passed.
  await Appointments.updateOne({ _id: created._id }, { $min: { "mail.dueAt": now } });
  noticesWritten();

  // Linked to a record of this practice: the booking goes into it at once.
  // Read after the insert: a link made meanwhile either sees this booking
  // (its own attach step) or is seen here.
  // The link is checked again after the write (services/links).
  await fileNewBooking(doctor.practiceId, caller.userId, created._id);

  return toPatientAppointment(created.toObject() as StoredAppointment, settings, now);
};

/**
 * Upcoming first (soonest first), then past (latest first): `upcoming` is 1
 * for a start at or after `now`, and the sort key is the start for upcoming
 * ones and minus the start for past ones.
 */
const upcomingFirstStages = (now: Date): PipelineStage[] => [
  {
    $addFields: {
      _upcoming: { $cond: [{ $gte: ["$startsAt", now] }, 1, 0] },
      _sortKey: {
        $cond: [
          { $gte: ["$startsAt", now] },
          { $toLong: "$startsAt" },
          { $multiply: [{ $toLong: "$startsAt" }, -1] },
        ],
      },
    },
  },
  { $sort: { _upcoming: -1, _sortKey: 1, _id: 1 } },
];

/** The booking settings of each practice in `practiceIds`. */
const settingsByPractice = async (practiceIds: string[]) => {
  const unique = [...new Set(practiceIds)];
  const settings = await Promise.all(unique.map((id) => getBookingSettings(id)));
  return new Map(unique.map((id, index) => [id, settings[index]]));
};

/**
 * The caller's appointments: its own online bookings (whatever history they
 * are in), and the appointments the practice entered in a medical history
 * linked to the caller, matched on that history's own practice. Nothing
 * else: a link is the only way an account sees an appointment it did not
 * book, and only through this list.
 */
export const getMyBookings = async (
  userId: string,
  { page, limit }: { page: number; limit: number },
  now: Date = new Date()
): Promise<PatientAppointmentsPage> => {
  const linked = await linkedHistoriesOf(userId);
  const [result] = await Appointments.aggregate<{
    items: ListedAppointment[];
    totalCount: number;
    totalPages: number;
    currentPage: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  }>([
    {
      $match: {
        $or: [
          { patientUserId: userId },
          ...linked.map((history) => ({
            practiceId: history.practiceId,
            medicalHistoryId: history.id,
            source: APPOINTMENT_SOURCE.PRACTICE,
          })),
        ],
      },
    },
    { $addFields: { _linkedRecord: { $ne: ["$patientUserId", userId] } } },
    ...upcomingFirstStages(now),
    ...(paginationStages(page, limit) as PipelineStage[]),
  ]);
  // Stored act names and prices; the current ones only for legacy entries.
  const items = await withLegacyActValues(result?.items ?? []);
  const settings = await settingsByPractice(items.map((item) => item.practiceId));
  return {
    items: items.map((item) =>
      toPatientAppointment(item, settings.get(item.practiceId)!, now, item._linkedRecord === true)
    ),
    totalCount: result?.totalCount ?? 0,
    totalPages: result?.totalPages ?? 0,
    currentPage: result?.currentPage ?? page,
    hasNextPage: result?.hasNextPage ?? false,
    hasPreviousPage: result?.hasPreviousPage ?? page > 1,
  };
};

const notFound = () => createHttpError(404, APPOINTMENT_NOT_FOUND_MESSAGE);

/**
 * Cancels the caller's own booking: only its own (another account's or an
 * unknown id is a 404), only while BOOKED and online (409), only until the
 * practice's cancellation deadline as set now (409, call the practice).
 * Already cancelled: answered as it is (200, idempotent).
 */
export const cancelMyBooking = async (
  userId: string,
  id: string,
  now: Date = new Date()
): Promise<PatientAppointment> => {
  const owned = { _id: id, patientUserId: userId };
  const stored = await Appointments.findOne(owned).lean();
  if (!stored) throw notFound();
  const settings = await getBookingSettings(stored.practiceId);
  if (stored.status === APPOINTMENT_STATUS.CANCELLED)
    return toPatientAppointment(stored, settings, now);
  if (stored.status !== APPOINTMENT_STATUS.BOOKED || stored.source !== APPOINTMENT_SOURCE.ONLINE)
    throw createHttpError(409, NOT_CANCELLABLE_MESSAGE);
  const deadline =
    new Date(stored.startsAt).getTime() - settings.cancellationDeadlineHours * HOUR;
  if (now.getTime() > deadline) throw createHttpError(409, TOO_LATE_TO_CANCEL_MESSAGE);

  // The patient's own cancellation email, and the doctor's notice unless the
  // doctor was never told of the booking, owed in the same update (email
  // step 4, services/bookingNotices).
  const cancelled = await Appointments.findOneAndUpdate(
    { ...owned, status: APPOINTMENT_STATUS.BOOKED },
    patientCancellationUpdate({
      now,
      cancelledFields: {
        status: APPOINTMENT_STATUS.CANCELLED,
        cancelledBy: CANCELLED_BY.PATIENT,
        cancelledAt: now,
      },
    }),
    { returnDocument: "after", updatePipeline: true }
  ).lean();
  if (cancelled) {
    noticesWritten();
    return toPatientAppointment(cancelled, settings, now);
  }

  // Changed meanwhile (cancelled by the practice, or moved on).
  const current = await Appointments.findOne(owned).lean();
  if (!current) throw notFound();
  if (current.status === APPOINTMENT_STATUS.CANCELLED)
    return toPatientAppointment(current, settings, now);
  throw createHttpError(409, NOT_CANCELLABLE_MESSAGE);
};

/** The fields of an online booking the practice sees (GET /appointments/online). */
export const PRACTICE_ONLINE_KEYS = [
  "_id",
  "startsAt",
  "endsAt",
  "status",
  "source",
  "doctorId",
  "reasonActId",
  "acts",
  "confirmedPrice",
  "paymentStatus",
  "patientSnapshot",
  "patientNote",
  "notes",
  "cancelledBy",
  "cancelledAt",
  "createdAt",
  "medicalHistoryId",
] as const;

/** An online booking as the practice list's aggregate reads it: stored values (an ObjectId id, dates). */
type StoredOnlineAppointment = Pick<
  LeanAppointmentDocument,
  (typeof PRACTICE_ONLINE_KEYS)[number] | "patientUserId"
>;
type StoredOnlineAppointmentsPage = Omit<PracticeOnlineAppointmentsPage, "items"> & {
  items: StoredOnlineAppointment[];
};

/** A stored date as the answer carries it (the ISO string JSON writes for a Date). */
const isoOrAbsent = (value: Date | undefined) => value?.toISOString();

export const getPracticeOnlineAppointments = async (
  practiceId: string,
  { page, limit, status }: { page: number; limit: number; status?: string },
  now: Date = new Date()
): Promise<PracticeOnlineAppointmentsPage> => {
  const [result] = await Appointments.aggregate<StoredOnlineAppointmentsPage>([
    {
      $match: {
        practiceId,
        source: APPOINTMENT_SOURCE.ONLINE,
        ...(status && { status }),
      },
    },
    ...upcomingFirstStages(now),
    {
      $project: {
        ...Object.fromEntries(PRACTICE_ONLINE_KEYS.map((key) => [key, 1])),
        // Read to tell whether the booking's history is linked to its
        // account; never answered.
        patientUserId: 1,
      },
    },
    ...(paginationStages(page, limit) as PipelineStage[]),
  ]);
  const rows = result?.items ?? [];
  const historyIds = [
    ...new Set(
      rows
        .map((row) => row.medicalHistoryId)
        .filter((id): id is string => typeof id === "string" && isValidObjectId(id))
    ),
  ];
  const linkedTo = new Map(
    (
      await MedicalHistories.find({ _id: { $in: historyIds }, practiceId }, { linkedUserId: 1 }).lean()
    ).map((history) => [history._id.toString(), history.linkedUserId])
  );
  // Stored act names and prices; the current ones only for legacy entries.
  const withActs = await withLegacyActValues(rows.map((row) => ({ ...row, practiceId })));
  const items = withActs.map(
    ({ patientUserId, practiceId: _practiceId, ...item }): PracticeOnlineAppointment => ({
      ...item,
      _id: item._id.toString(),
      startsAt: item.startsAt.toISOString(),
      endsAt: item.endsAt.toISOString(),
      cancelledAt: isoOrAbsent(item.cancelledAt),
      createdAt: isoOrAbsent(item.createdAt),
      linked:
        typeof item.medicalHistoryId === "string" &&
        typeof patientUserId === "string" &&
        linkedTo.get(item.medicalHistoryId) === patientUserId,
    })
  );
  return {
    items,
    totalCount: result?.totalCount ?? 0,
    totalPages: result?.totalPages ?? 0,
    currentPage: result?.currentPage ?? page,
    hasNextPage: result?.hasNextPage ?? false,
    hasPreviousPage: result?.hasPreviousPage ?? page > 1,
  };
};
