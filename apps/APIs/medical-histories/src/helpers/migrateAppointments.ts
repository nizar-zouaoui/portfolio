/**
 * Start-up migration to the appointment shape of build step 1:
 *
 * 1. Each medical history that still holds an `appointmentIds` list hands its
 *    id to the listed appointments that have no `medicalHistoryId` yet, then
 *    loses the list. Histories are taken in `_id` order, so when two lists
 *    name the same appointment the older history wins; the other listing is
 *    logged. A listed id that matches no appointment is counted and logged.
 * 2. An appointment with `date` and no `startsAt` gets `startsAt = date` and
 *    `endsAt = date + 30 minutes` (unless it has an `endsAt`), and loses
 *    `date`.
 * 3. An appointment without `status` becomes COMPLETED when it starts in the
 *    past, BOOKED otherwise; one without `source` becomes PRACTICE.
 * 4. Appointments left without `medicalHistoryId` (orphans) are not touched;
 *    the number of those made by the practice (source PRACTICE) is logged as
 *    a warning. An online booking (source ONLINE, a later step) may have no
 *    medical history yet and is not an orphan.
 *
 * Nothing is ever deleted. Every step filters on what it changes, so a second
 * run finds nothing to do. The raw collections are used on purpose: the
 * schemas no longer know `appointmentIds` or `date`.
 */
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  DEFAULT_APPOINTMENT_MINUTES,
} from "@nizar-repo/medical-histories-types/enums";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";

import logger from "helpers/logger";

export interface AppointmentMigrationResult {
  /** Medical histories whose `appointmentIds` list was removed. */
  historiesUnlisted: number;
  /** Appointments that got their `medicalHistoryId` from a list. */
  linked: number;
  /** Listings of an appointment that already belonged to another history. */
  listedTwice: number;
  /** Listed ids that match no appointment. */
  listedMissing: number;
  /** Appointments whose `date` became `startsAt` and `endsAt`. */
  datesConverted: number;
  /** Appointments that got a `status`. */
  statusesSet: number;
  /** Appointments that got a `source`. */
  sourcesSet: number;
  /** PRACTICE appointments without `medicalHistoryId` after the migration. */
  orphans: number;
}

type LegacyHistory = { _id: Types.ObjectId; appointmentIds?: unknown };

const toObjectId = (id: unknown) => {
  const text = String(id);
  return /^[0-9a-f]{24}$/i.test(text) ? new Types.ObjectId(text) : undefined;
};

/** Step 1: from the histories' id lists to `appointments.medicalHistoryId`. */
const linkListedAppointments = async (result: AppointmentMigrationResult) => {
  const histories = MedicalHistories.collection
    .find({ appointmentIds: { $exists: true } })
    .sort({ _id: 1 });

  for await (const history of histories as AsyncIterable<LegacyHistory>) {
    const historyId = history._id.toString();
    const listed = Array.isArray(history.appointmentIds)
      ? history.appointmentIds
      : [];

    for (const id of listed) {
      const appointmentId = toObjectId(id);
      if (!appointmentId) {
        result.listedMissing++;
        logger.warn(
          `Appointment migration: medical history ${historyId} lists ${String(id)}, which is not an appointment id; ignored.`
        );
        continue;
      }
      const { modifiedCount } = await Appointments.collection.updateOne(
        { _id: appointmentId, medicalHistoryId: null },
        { $set: { medicalHistoryId: historyId } }
      );
      if (modifiedCount) {
        result.linked++;
        continue;
      }
      const owner = await Appointments.collection.findOne(
        { _id: appointmentId },
        { projection: { medicalHistoryId: 1 } }
      );
      if (!owner) {
        result.listedMissing++;
        logger.warn(
          `Appointment migration: medical history ${historyId} lists appointment ${appointmentId}, which does not exist; ignored.`
        );
      } else if (owner.medicalHistoryId !== historyId) {
        result.listedTwice++;
        logger.warn(
          `Appointment migration: appointment ${appointmentId} is also listed by medical history ${historyId}; it stays in medical history ${String(owner.medicalHistoryId)}.`
        );
      }
    }

    const { modifiedCount } = await MedicalHistories.collection.updateOne(
      { _id: history._id },
      { $unset: { appointmentIds: "" } }
    );
    result.historiesUnlisted += modifiedCount;
  }
};

/** Step 2: `date` becomes `startsAt` and `endsAt`. */
const convertDates = async (result: AppointmentMigrationResult) => {
  const { modifiedCount } = await Appointments.collection.updateMany(
    { date: { $type: "date" }, startsAt: { $exists: false } },
    [
      {
        $set: {
          startsAt: "$date",
          endsAt: {
            $ifNull: [
              "$endsAt",
              { $add: ["$date", DEFAULT_APPOINTMENT_MINUTES * 60 * 1000] },
            ],
          },
        },
      },
      { $unset: "date" },
    ]
  );
  result.datesConverted = modifiedCount;
};

/** Step 3: a status from the start time, and PRACTICE as the source. */
const fillStatusAndSource = async (
  result: AppointmentMigrationResult,
  now: Date
) => {
  const completed = await Appointments.collection.updateMany(
    { status: null, startsAt: { $lt: now } },
    { $set: { status: APPOINTMENT_STATUS.COMPLETED } }
  );
  const booked = await Appointments.collection.updateMany(
    { status: null },
    { $set: { status: APPOINTMENT_STATUS.BOOKED } }
  );
  result.statusesSet = completed.modifiedCount + booked.modifiedCount;

  const sources = await Appointments.collection.updateMany(
    { source: null },
    { $set: { source: APPOINTMENT_SOURCE.PRACTICE } }
  );
  result.sourcesSet = sources.modifiedCount;
};

export const migrateAppointments = async (
  now: Date = new Date()
): Promise<AppointmentMigrationResult> => {
  const result: AppointmentMigrationResult = {
    historiesUnlisted: 0,
    linked: 0,
    listedTwice: 0,
    listedMissing: 0,
    datesConverted: 0,
    statusesSet: 0,
    sourcesSet: 0,
    orphans: 0,
  };

  await linkListedAppointments(result);
  await convertDates(result);
  await fillStatusAndSource(result, now);

  result.orphans = await Appointments.collection.countDocuments({
    medicalHistoryId: null,
    source: APPOINTMENT_SOURCE.PRACTICE,
  });
  if (result.orphans)
    logger.warn(
      `Appointment migration: ${result.orphans} appointments belong to no medical history; left unchanged.`
    );

  logger.info(
    `Appointment migration: ${result.linked} appointments linked from ${result.historiesUnlisted} medical history lists (${result.listedTwice} listed twice, ${result.listedMissing} listed but missing), ${result.datesConverted} dates converted, ${result.statusesSet} statuses and ${result.sourcesSet} sources set, ${result.orphans} orphans`
  );
  return result;
};
