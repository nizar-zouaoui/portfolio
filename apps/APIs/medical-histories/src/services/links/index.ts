/**
 * Linking an online account to a patient record (build step 6a, decision
 * D21): only a member of the practice links an account to one of the
 * practice's medical histories; matching details never link anything.
 *
 * The link lives on the medical history (`linkedUserId`, `linkedAt`,
 * `linkedBy`). Rules:
 * - one linked account per history (a conditional update that only writes a
 *   history without a link);
 * - one linked history per account in a practice (the unique partial index
 *   MEDICAL_HISTORY_LINK_INDEX, not only a check);
 * - the account's online bookings in that practice that are in no history
 *   yet are put in the linked history (this booking included).
 *
 * No transaction (a standalone MongoDB). The link is written first and the
 * bookings are attached after it, each step a single-document conditional
 * write or one `updateMany` that only touches bookings without a history, so
 * repeating the whole call after a failure at any point finishes the job and
 * changes nothing that is already done.
 */
import { LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import { LinkBookingResult, UnlinkResult } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_SOURCE } from "@nizar-repo/medical-histories-types/enums";
import createHttpError from "http-errors";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { isValidObjectId, Types } from "mongoose";
import { isAccountEmailConfirmed } from "services/authApi";

import logger from "helpers/logger";

import { queueAccountLinkedEmail } from "./accountLinkedEmail";

export const LINK_MESSAGES = {
  NOT_ONLINE: "Only an online booking can be linked to a patient record",
  OWN_ACCOUNT: "You cannot link your own account to a patient record",
  BOOKING_IN_OTHER_RECORD: "This booking is already in another patient record",
  RECORD_LINKED_TO_OTHER_ACCOUNT: "This patient record is linked to another online account",
  ACCOUNT_LINKED_TO_OTHER_RECORD:
    "The account that made this booking is already linked to another patient record of this practice",
  LINK_REMOVED_MEANWHILE:
    "The link was removed while it was being made. Please try again.",
  ACCOUNT_NOT_CONFIRMED: LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE,
  CONFIRMATION_UNKNOWN:
    "Whether this account confirmed its email address cannot be checked right now. Please try again in a moment.",
} as const;

export const APPOINTMENT_NOT_FOUND = "Appointment not found";
export const MEDICAL_HISTORY_NOT_FOUND = "MedicalHistory not found";

const conflict = (message: string) => createHttpError(409, message);

/** A unique index refused the write (MongoDB error 11000). */
const isDuplicateKeyError = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;

/** Everything a link writes on a history; removed together on unlink. */
const LINK_FIELDS = {
  linkedUserId: "",
  linkedAt: "",
  linkedBy: "",
  linkedAccountEmail: "",
  linkedByEmail: "",
} as const;

/** Whether the history is (still) linked to `account`, read now. */
const isLinkedTo = async (practiceId: string, medicalHistoryId: string, account: string) =>
  !!(await MedicalHistories.exists({ _id: medicalHistoryId, practiceId, linkedUserId: account }));

/**
 * Puts the given online bookings of `account` (only those still in no
 * history) into `medicalHistoryId`, then reads the link again: if the
 * history is no longer linked to that account (removed or replaced by a
 * racing request), the bookings this call put there are taken out again
 * (only those still in that history), so a booking never stays filed in a
 * record that is not linked to its account. Answers how many stayed.
 *
 * Without transactions a window remains between the re-read and the undo;
 * a link made again in that window finds the bookings without a history and
 * files them again when repeated (or with the account's next booking).
 */
export const attachToLinkedHistory = async (
  practiceId: string,
  account: string,
  medicalHistoryId: string,
  bookingIds: Types.ObjectId[]
) => {
  if (bookingIds.length === 0) return { attached: 0, stillLinked: await isLinkedTo(practiceId, medicalHistoryId, account) };
  const attached = await Appointments.updateMany(
    {
      _id: { $in: bookingIds },
      practiceId,
      patientUserId: account,
      source: APPOINTMENT_SOURCE.ONLINE,
      medicalHistoryId: null,
    },
    { $set: { medicalHistoryId } }
  );
  if (await isLinkedTo(practiceId, medicalHistoryId, account))
    return { attached: attached.modifiedCount, stillLinked: true };
  await Appointments.updateMany(
    { _id: { $in: bookingIds }, practiceId, patientUserId: account, medicalHistoryId },
    { $unset: { medicalHistoryId: "" } }
  );
  return { attached: 0, stillLinked: false };
};

/**
 * POST /appointments/:id/link. The booking and the history must both be the
 * caller's practice's (404 otherwise, exactly like a missing one).
 *
 * Order of checks: booking (404), history (404), booking is an online
 * booking with an account (409), the account is not the caller's own (409),
 * booking not in another history (409), history not linked to another
 * account (409), the account's email address is confirmed now, asked of the
 * auth API (409; 503 when it cannot be asked), account not linked to
 * another history of the practice (409, also the duplicate key of the
 * unique index when two links race).
 *
 * The answer reflects the state read after the writes: if the link is not
 * there at the end (removed or replaced meanwhile), it is a 409 and the
 * bookings this call filed are taken out again.
 */
export const linkBooking = async (
  practiceId: string,
  appointmentId: string,
  medicalHistoryId: string,
  { linkedBy, linkedByEmail }: { linkedBy: string; linkedByEmail?: string },
  now: Date = new Date()
): Promise<LinkBookingResult> => {
  const booking = await Appointments.findOne(
    { _id: appointmentId, practiceId },
    { source: 1, patientUserId: 1, medicalHistoryId: 1, patientSnapshot: 1 }
  ).lean();
  if (!booking) throw createHttpError(404, APPOINTMENT_NOT_FOUND);
  const history = await MedicalHistories.findOne(
    { _id: medicalHistoryId, practiceId },
    { linkedUserId: 1, linkedAt: 1 }
  ).lean();
  if (!history) throw createHttpError(404, MEDICAL_HISTORY_NOT_FOUND);

  const account = booking.patientUserId;
  if (booking.source !== APPOINTMENT_SOURCE.ONLINE || typeof account !== "string" || !account)
    throw conflict(LINK_MESSAGES.NOT_ONLINE);
  // A member never links its own account: its personal account would keep
  // the record after it leaves the practice.
  if (account === linkedBy) throw conflict(LINK_MESSAGES.OWN_ACCOUNT);
  if (booking.medicalHistoryId && booking.medicalHistoryId !== medicalHistoryId)
    throw conflict(LINK_MESSAGES.BOOKING_IN_OTHER_RECORD);
  if (history.linkedUserId && history.linkedUserId !== account)
    throw conflict(LINK_MESSAGES.RECORD_LINKED_TO_OTHER_ACCOUNT);

  // The account must have confirmed its email address (D38), asked of the
  // auth API now: the caller's token says nothing about that account. Any
  // doubt (the auth API down, an unexpected answer) refuses the link.
  let confirmed: boolean;
  try {
    confirmed = await isAccountEmailConfirmed(account);
  } catch (error) {
    logger.error(`The email confirmation of account ${account} could not be checked: ${(error as Error).message}`);
    throw createHttpError(503, LINK_MESSAGES.CONFIRMATION_UNKNOWN);
  }
  if (!confirmed) throw conflict(LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE);

  if (!history.linkedUserId) {
    // A friendlier early answer; the unique index below is the real guard.
    if (
      await MedicalHistories.exists({
        practiceId,
        linkedUserId: account,
        _id: { $ne: history._id },
      })
    )
      throw conflict(LINK_MESSAGES.ACCOUNT_LINKED_TO_OTHER_RECORD);

    try {
      const written = await MedicalHistories.updateOne(
        { _id: history._id, practiceId, linkedUserId: { $exists: false } },
        {
          $set: {
            linkedUserId: account,
            linkedAt: now,
            linkedBy,
            ...(booking.patientSnapshot?.email && {
              linkedAccountEmail: booking.patientSnapshot.email,
            }),
            ...(linkedByEmail && { linkedByEmail }),
          },
          // A new link ends what the account linked before may still claim.
          $unset: { unlinkedUserId: "" },
        }
      );
      // The link is true now. Only the call whose conditional write made it
      // tells the account (a repeat finds the history already linked and
      // writes nothing; of two racing calls only one write matches). The
      // email is queued in the background: the link never waits for it.
      if (written.modifiedCount === 1)
        void queueAccountLinkedEmail({
          medicalHistoryId: history._id.toString(),
          practiceId,
          account,
          linkedAt: now,
        });
    } catch (error) {
      if (isDuplicateKeyError(error)) throw conflict(LINK_MESSAGES.ACCOUNT_LINKED_TO_OTHER_RECORD);
      throw error;
    }
  }

  // Every online booking of the account in this practice that is in no
  // history yet (this one included) goes into the linked history. Bookings
  // already in a history are never moved.
  const pending = (
    await Appointments.find(
      { practiceId, patientUserId: account, source: APPOINTMENT_SOURCE.ONLINE, medicalHistoryId: null },
      { _id: 1 }
    ).lean()
  ).map((entry) => entry._id);
  const { attached, stillLinked } = await attachToLinkedHistory(
    practiceId,
    account,
    medicalHistoryId,
    pending
  );

  // Answer from the state now: the link must be there, to this account.
  const current = await MedicalHistories.findOne(
    { _id: history._id, practiceId },
    { linkedUserId: 1, linkedAt: 1 }
  ).lean();
  if (!current) throw createHttpError(404, MEDICAL_HISTORY_NOT_FOUND);
  if (!stillLinked || current.linkedUserId !== account) {
    if (current.linkedUserId) throw conflict(LINK_MESSAGES.RECORD_LINKED_TO_OTHER_ACCOUNT);
    throw conflict(LINK_MESSAGES.LINK_REMOVED_MEANWHILE);
  }

  return {
    medicalHistoryId,
    linkedAt: new Date(current.linkedAt ?? now).toISOString(),
    attachedAppointments: attached,
  };
};

/**
 * A new online booking of an account linked to a history of the doctor's
 * practice goes into that history, checked again after the write (see
 * attachToLinkedHistory); if the link moved meanwhile, the next linked
 * history (if any) is tried, at most three times.
 */
export const fileNewBooking = async (
  practiceId: string,
  account: string,
  bookingId: Types.ObjectId
) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const linked = await linkedHistoryIn(practiceId, account);
    if (!linked) return null;
    const { stillLinked } = await attachToLinkedHistory(practiceId, account, linked, [bookingId]);
    if (stillLinked) return linked;
  }
  return null;
};

/**
 * DELETE /medical-histories/:id/link: the practice removes the link of one
 * of its histories (404 otherwise). Idempotent. The appointments keep their
 * `medicalHistoryId`: they stay in the practice's patient file. The answer
 * is read after the write: `linked: true` when the history is linked now
 * (a racing request linked it again meanwhile).
 */
export const unlinkMedicalHistory = async (
  practiceId: string,
  id: string
): Promise<UnlinkResult> => {
  const history = await MedicalHistories.findOne({ _id: id, practiceId }, { linkedUserId: 1 }).lean();
  if (!history) throw createHttpError(404, MEDICAL_HISTORY_NOT_FOUND);
  if (history.linkedUserId)
    await MedicalHistories.updateOne(
      { _id: history._id, practiceId, linkedUserId: history.linkedUserId },
      { $unset: LINK_FIELDS, $set: { unlinkedUserId: history.linkedUserId } }
    );
  const current = await MedicalHistories.findOne({ _id: id, practiceId }, { linkedUserId: 1 }).lean();
  if (!current) throw createHttpError(404, MEDICAL_HISTORY_NOT_FOUND);
  return { linked: !!current.linkedUserId };
};

/**
 * The medical history ids an account is linked to, with their practice
 * (GET /bookings/mine).
 */
export const linkedHistoriesOf = async (userId: string) =>
  (
    await MedicalHistories.find({ linkedUserId: userId }, { _id: 1, practiceId: 1 }).lean()
  ).map((history) => ({ id: history._id.toString(), practiceId: history.practiceId }));

/**
 * POST /bookings/:id/unlink: the account removes its own link to the
 * practice of an appointment it can see (its own online booking, or an
 * appointment the practice entered in a history linked to it). Another
 * account's appointment, or one it cannot see, is a 404.
 *
 * Idempotent: an own booking stays visible, so a repeat is answered the
 * same way; a practice-entered appointment is no longer visible after the
 * unlink, so the history remembers the account whose link was removed last
 * (`unlinkedUserId`, cleared by the next link) only to answer that account's
 * repeat the same way. It never makes anything visible.
 */
export const unlinkMine = async (userId: string, appointmentId: string): Promise<UnlinkResult> => {
  const appointment = await Appointments.findOne(
    { _id: appointmentId },
    { practiceId: 1, patientUserId: 1, medicalHistoryId: 1, source: 1 }
  ).lean();
  if (!appointment) throw createHttpError(404, APPOINTMENT_NOT_FOUND);

  let allowed = appointment.patientUserId === userId;
  if (
    !allowed &&
    appointment.source === APPOINTMENT_SOURCE.PRACTICE &&
    typeof appointment.medicalHistoryId === "string" &&
    isValidObjectId(appointment.medicalHistoryId)
  ) {
    const history = await MedicalHistories.findOne(
      { _id: appointment.medicalHistoryId, practiceId: appointment.practiceId },
      { linkedUserId: 1, unlinkedUserId: 1 }
    ).lean();
    allowed = history?.linkedUserId === userId || history?.unlinkedUserId === userId;
  }
  if (!allowed) throw createHttpError(404, APPOINTMENT_NOT_FOUND);

  await MedicalHistories.updateMany(
    { practiceId: appointment.practiceId, linkedUserId: userId },
    { $unset: LINK_FIELDS, $set: { unlinkedUserId: userId } }
  );
  // Read after the write: only a practice member can link it again meanwhile.
  return {
    linked: !!(await MedicalHistories.exists({
      practiceId: appointment.practiceId,
      linkedUserId: userId,
    })),
  };
};

/**
 * The history an account is linked to in a practice, if any (a new online
 * booking goes into it at once).
 */
export const linkedHistoryIn = async (practiceId: string, userId: string) => {
  const history = await MedicalHistories.findOne(
    { practiceId, linkedUserId: userId },
    { _id: 1 }
  ).lean();
  return history ? history._id.toString() : null;
};
