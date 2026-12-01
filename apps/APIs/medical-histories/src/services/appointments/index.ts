import { pick } from "@nizar-repo/custom-router/pick";
import {
  APPOINTMENT_NOTICE,
  AppointmentCreateBody,
  AppointmentRouteTypes,
  AppointmentUpdateBody,
  CANCELLED_BY,
  IAppointment,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  DEFAULT_APPOINTMENT_MINUTES,
} from "@nizar-repo/medical-histories-types/enums";
import createHttpError from "http-errors";
import Acts from "models/acts";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { isValidObjectId } from "mongoose";
import {
  eventMailUpdate,
  isInsideReminderWindow,
  newAppointmentMail,
  noticesWritten,
} from "services/bookingNotices";
import { isDuplicateKeyError } from "services/bookings";
import { ENDS_AT_AFTER_STARTS_AT } from "validators/appointments";

import {
  hasSnapshot,
  StoredActEntry,
  withLegacyActValues,
} from "helpers/actSnapshots";
import { occupiedSlotStarts, SlotInputError } from "helpers/slots";

/**
 * The fields a request may write on an appointment. `medicalHistoryId` comes
 * from the path and `source` is always PRACTICE on these routes.
 */
export const WRITABLE_APPOINTMENT_FIELDS = [
  "startsAt",
  "endsAt",
  "status",
  "notes",
  "acts",
  "confirmedPrice",
  "paymentStatus",
] as const;

const MINUTE = 60 * 1000;

/*
 * Every function takes the caller's practice (from the verified token). An
 * appointment, a medical history or an act of another practice is answered
 * exactly like a missing one.
 */

/** Each act as sent: its id and, when given, the teeth (nothing else). */
const cleanActs = (acts: IAppointment["acts"]) =>
  acts.map(({ id, teeth }) => ({ id, ...(teeth !== undefined && { teeth }) }));

type ActFieldError = {
  type: "field";
  location: "body";
  path: string;
  value: unknown;
  msg: string;
};

/**
 * The acts to store on an appointment, each with the name and price it is
 * put on the appointment with (build step 6b):
 *
 * - an entry whose act id was already on the appointment (`kept`, matched in
 *   order, once per stored entry) keeps the stored name and price; it may be
 *   an archived act or (a legacy entry) one that no longer exists; a legacy
 *   entry without stored values gets the act's current ones when the act
 *   still exists;
 * - any other entry must be an ACTIVE act of the practice and gets its
 *   current name and price; otherwise 422 naming each `acts[n].id` ("Act not
 *   found", the answer of an unknown act).
 */
const resolveActs = async (
  practiceId: string,
  acts: IAppointment["acts"],
  kept: StoredActEntry[] = []
): Promise<StoredActEntry[]> => {
  const ids = [
    ...new Set(acts.map((act) => act.id).filter((id) => isValidObjectId(id))),
  ];
  const found = new Map(
    (
      await Acts.find(
        { _id: { $in: ids }, practiceId },
        { _id: 1, name: 1, price: 1, archived: 1 }
      ).lean()
    ).map((act) => [act._id.toString(), act])
  );
  const remaining = new Map<string, StoredActEntry[]>();
  for (const entry of kept)
    remaining.set(entry.id, [...(remaining.get(entry.id) ?? []), entry]);

  const resolved: StoredActEntry[] = [];
  const fields: ActFieldError[] = [];
  acts.forEach((act, index) => {
    const teeth = act.teeth !== undefined ? { teeth: act.teeth } : {};
    const current = found.get(act.id);
    const stored = remaining.get(act.id)?.shift();
    if (stored) {
      const values = hasSnapshot(stored)
        ? { name: stored.name, price: stored.price }
        : current
          ? { name: current.name, price: current.price }
          : {};
      resolved.push({ id: act.id, ...teeth, ...values });
      return;
    }
    if (!current || current.archived === true) {
      fields.push({
        type: "field",
        location: "body",
        path: `acts[${index}].id`,
        value: act.id,
        msg: "Act not found",
      });
      return;
    }
    resolved.push({
      id: act.id,
      ...teeth,
      name: current.name,
      price: current.price,
    });
  });
  if (fields.length) throw createHttpError(422, { fields });
  return resolved;
};

/** 422 naming `endsAt`, in the validators' format. */
const endsAtNotAfterStart = (endsAt: unknown, msg: string = ENDS_AT_AFTER_STARTS_AT) =>
  createHttpError(422, {
    fields: [
      {
        type: "field" as const,
        location: "body" as const,
        path: "endsAt",
        value: endsAt,
        msg,
      },
    ],
  });

type Writable = Partial<Pick<IAppointment, (typeof WRITABLE_APPOINTMENT_FIELDS)[number]>>;

const toWritable = (data: AppointmentUpdateBody): Writable => {
  const writable: Writable = pick(
    data as Partial<IAppointment>,
    WRITABLE_APPOINTMENT_FIELDS
  );
  if (writable.acts) writable.acts = cleanActs(writable.acts);
  if (writable.startsAt) writable.startsAt = new Date(writable.startsAt);
  if (writable.endsAt) writable.endsAt = new Date(writable.endsAt);
  return writable;
};

export const getAppointmentDataById = async (
  practiceId: string,
  id: string
): Promise<AppointmentRouteTypes["/appointments/:id"]["GET"]["response"]> => {
  const appointmentData = await Appointments.findOne({
    _id: id,
    practiceId,
  }).lean();

  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }

  // Stored act names and prices; the current ones only for legacy entries.
  const [withActs] = await withLegacyActValues([appointmentData]);
  return withActs;
};

/**
 * Creates a PRACTICE appointment in a medical history of the practice (404
 * otherwise), with acts of the practice only (422 otherwise), with
 * `doctorId` (the caller's account id; never from the body). `endsAt`
 * defaults to `startsAt` + 30 minutes; `status` to BOOKED for a start in the
 * future, COMPLETED otherwise.
 *
 * Email step 4: such an appointment makes no notice owed; it gets the
 * reminder when its history is linked to an account (A30), except when it is
 * made inside the reminder window (the patient was just told in person).
 */
export const addAppointmentData = async (
  practiceId: string,
  medicalHistoryId: string,
  data: AppointmentCreateBody,
  { doctorId }: { doctorId: string },
  now: Date = new Date()
) => {
  if (!(await MedicalHistories.exists({ _id: medicalHistoryId, practiceId })))
    throw createHttpError(404, "MedicalHistory not found");
  const writable = toWritable(data);
  writable.acts = await resolveActs(practiceId, data.acts);
  const startsAt = writable.startsAt!;
  const endsAt =
    writable.endsAt ??
    new Date(startsAt.getTime() + DEFAULT_APPOINTMENT_MINUTES * MINUTE);
  const status =
    writable.status ??
    (startsAt.getTime() > now.getTime()
      ? APPOINTMENT_STATUS.BOOKED
      : APPOINTMENT_STATUS.COMPLETED);

  await Appointments.create({
    ...writable,
    startsAt,
    endsAt,
    status,
    medicalHistoryId,
    practiceId,
    doctorId,
    source: APPOINTMENT_SOURCE.PRACTICE,
    mail: newAppointmentMail([], { startsAt, now }),
  });

  return "OK";
};

/** 409 answered when a change would make two online bookings of a doctor share time. */
export const ONLINE_COLLISION_MESSAGE =
  "This time overlaps another online booking of the doctor";

/**
 * Changes the fields sent (WRITABLE_APPOINTMENT_FIELDS only: never
 * `patientUserId`, `patientSnapshot`, `source`, `slots` or the practice). A
 * new `startsAt` without `endsAt` keeps the appointment's duration; an
 * `endsAt` alone must be after the stored start.
 *
 * Cancelling (status CANCELLED) records `cancelledBy: PRACTICE` and
 * `cancelledAt`; leaving CANCELLED removes both. New `acts` (any source)
 * store each act's name and price: an act already on the appointment keeps
 * the stored ones (even archived), an act added now must be active and gets
 * its current ones (resolveActs). On an ONLINE appointment, a
 * new time, or a return to BOOKED from another status, recomputes `slots` (and `endsAt`) in 5-minute units, and the unique online booking index
 * still applies: a change that would share a slot with another BOOKED online
 * booking of the doctor is a 409 and changes nothing.
 */
export const updateAppointmentData = async (
  practiceId: string,
  id: string,
  data: AppointmentUpdateBody,
  now: Date = new Date()
) => {
  const update: Writable & Record<string, unknown> = toWritable(data);
  const stored = await Appointments.findOne(
    { _id: id, practiceId },
    { startsAt: 1, endsAt: 1, status: 1, source: 1, acts: 1, patientUserId: 1 }
  ).lean();
  if (!stored) throw createHttpError(404, "Appointment not found");
  const online = stored.source === APPOINTMENT_SOURCE.ONLINE;
  // Acts already on the appointment keep their stored name and price; new
  // ones must be active acts and get their current values.
  if (update.acts)
    update.acts = await resolveActs(
      practiceId,
      update.acts,
      (stored.acts ?? []) as StoredActEntry[]
    );

  if (update.startsAt || update.endsAt) {
    if (update.startsAt && !update.endsAt) {
      const duration =
        new Date(stored.endsAt).getTime() - new Date(stored.startsAt).getTime();
      update.endsAt = new Date(update.startsAt.getTime() + duration);
    }
    const startsAt = update.startsAt ?? new Date(stored.startsAt);
    if (update.endsAt!.getTime() <= startsAt.getTime())
      throw endsAtNotAfterStart(data.endsAt);
  }

  // An online appointment that is BOOKED after this write has its units
  // (`slots`, what the unique index compares) computed from its resulting
  // start and end in the same write: when its time is sent, and when it
  // comes back to BOOKED from another status (its stored units may be of a
  // former slot length). Units of any other status are outside the partial
  // index and are kept, so a cancelled booking never blocks a time.
  const rebooked =
    update.status === APPOINTMENT_STATUS.BOOKED && stored.status !== APPOINTMENT_STATUS.BOOKED;
  if (online && (update.startsAt || update.endsAt || rebooked)) {
    try {
      update.slots = occupiedSlotStarts(
        update.startsAt ?? new Date(stored.startsAt),
        update.endsAt ?? new Date(stored.endsAt)
      );
    } catch (error) {
      if (error instanceof SlotInputError) throw endsAtNotAfterStart(data.endsAt, error.message);
      throw error;
    }
  }

  const unset: Record<string, ""> = {};
  if (update.status === APPOINTMENT_STATUS.CANCELLED && stored.status !== APPOINTMENT_STATUS.CANCELLED) {
    update.cancelledBy = CANCELLED_BY.PRACTICE;
    update.cancelledAt = now;
  } else if (
    update.status !== undefined &&
    update.status !== APPOINTMENT_STATUS.CANCELLED &&
    stored.status === APPOINTMENT_STATUS.CANCELLED
  ) {
    unset.cancelledBy = "";
    unset.cancelledAt = "";
  }

  // Email step 4, in this same update: an online booking cancelled by the
  // practice owes the patient an email; one moved to another start while
  // booked owes the patient the new time. Any appointment moved (or created)
  // inside the reminder window has its reminder for that start handled: the
  // patient was just told.
  const finalStatus = update.status ?? stored.status;
  const finalStart = update.startsAt ?? new Date(stored.startsAt);
  const moved =
    update.startsAt !== undefined &&
    update.startsAt.getTime() !== new Date(stored.startsAt).getTime();
  const owed: APPOINTMENT_NOTICE[] = [];
  if (online && stored.patientUserId) {
    if (
      update.status === APPOINTMENT_STATUS.CANCELLED &&
      stored.status === APPOINTMENT_STATUS.BOOKED
    )
      owed.push(APPOINTMENT_NOTICE.CANCELLED_PATIENT);
    else if (moved && finalStatus === APPOINTMENT_STATUS.BOOKED)
      owed.push(APPOINTMENT_NOTICE.MOVED_PATIENT);
  }
  const mailUpdate = eventMailUpdate(owed, {
    now,
    reminderFor:
      moved && finalStatus === APPOINTMENT_STATUS.BOOKED && isInsideReminderWindow(finalStart, now)
        ? finalStart
        : undefined,
  });

  let appointmentData;
  try {
    appointmentData = await Appointments.findOneAndUpdate(
      { _id: id, practiceId },
      {
        ...mailUpdate,
        $set: { ...update, ...mailUpdate.$set },
        ...(Object.keys(unset).length > 0 && { $unset: unset }),
      },
      { runValidators: true }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) throw createHttpError(409, ONLINE_COLLISION_MESSAGE);
    throw error;
  }
  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }
  if (owed.length > 0) noticesWritten();
};

/**
 * 409 for deleting an online booking that has not begun and is not cancelled
 * (booked, or marked completed or no-show early): deleting it would make it
 * disappear without the patient being told. A cancellation tells them (email
 * step 4); the cancelled booking can then be deleted.
 */
export const LIVE_ONLINE_BOOKING_DELETE_MESSAGE =
  "This online booking has not been cancelled and has not begun. Cancel it first, so the patient is told; it can be deleted once cancelled.";

/** An online booking that has not begun at `now` and is not CANCELLED. */
const liveOnlineBooking = (now: Date) => ({
  source: APPOINTMENT_SOURCE.ONLINE,
  status: { $ne: APPOINTMENT_STATUS.CANCELLED },
  startsAt: { $gt: now },
});

/**
 * Deletes an appointment of the practice (404 otherwise), except a live
 * online booking that has not begun and is not cancelled, whatever its other
 * status (409 LIVE_ONLINE_BOOKING_DELETE_MESSAGE). The refusal is part of the
 * delete's own filter, so a booking that becomes live again between a check
 * and the delete can never be removed. Practice-made appointments, and online
 * bookings that are cancelled or already begun, are deleted as before.
 */
export const deleteAppointmentData = async (
  practiceId: string,
  id: string,
  now: Date = new Date()
) => {
  const appointmentData = await Appointments.findOneAndDelete({
    _id: id,
    practiceId,
    $nor: [liveOnlineBooking(now)],
  });
  if (appointmentData) return;
  if (await Appointments.exists({ _id: id, practiceId, ...liveOnlineBooking(now) }))
    throw createHttpError(409, LIVE_ONLINE_BOOKING_DELETE_MESSAGE);
  throw createHttpError(404, "Appointment not found");
};
