import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import { ACT_DURATION_LIMITS, IAct } from "@nizar-repo/medical-histories-types";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import createHttpError from "http-errors";
import Acts from "models/acts";
import { isDuplicateKeyError } from "services/bookings";

import { ACTIVE_ACT } from "helpers/findPaginatedActs";

/*
 * Every function takes the caller's practice (from the verified token) and
 * reads or writes only that practice's acts. An act of another practice is
 * answered exactly like a missing one: 404 "Act not found".
 *
 * Acts are archived, never deleted (build step 6b): an archived act stays
 * for everything that already refers to it, is left out of lists and
 * selections, and can be restored.
 */

/** The fields a request may write on an act (never `archived`). */
export const WRITABLE_ACT_FIELDS = [
  "name",
  "price",
  "description",
  "durationMinutes",
  "bookableOnline",
] as const;

/** 409 of a restore whose name is taken by an active act of the practice. */
export const restoreNameTakenMessage = (name: string) =>
  `An active act is already named "${name}". Rename one of them, then restore this act.`;

/**
 * A duplicate name names `name` only, never `practiceId` (the caller's own
 * practice, which the request did not write).
 */
const duplicateError = (error: unknown) =>
  handleDuplicateFieldsError(error, { hiddenFields: ["practiceId"] });

const notFound = () => createHttpError(404, "Act not found");

/** The active acts by default; the archived ones when `archived` is true. */
export const getActsPaginated = async (
  practiceId: string,
  query: PaginationQuery,
  { archived = false }: { archived?: boolean } = {}
) => Acts.findPaginated(practiceId, query, { archived });

/** An act of the practice, archived or not (with its `archived` flag). */
export const getActById = async (practiceId: string, id: string) => {
  const actData = await Acts.findOne({ _id: id, practiceId }).lean();
  if (!actData) throw notFound();
  return {
    ...actData,
    // An act stored before durations existed (until the start-up migration
    // gives it one) reads as 30 minutes.
    durationMinutes: actData.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
    archived: actData.archived === true,
  };
};

export const addAct = async (practiceId: string, data: IAct) => {
  try {
    await Acts.create({
      ...pick(data, WRITABLE_ACT_FIELDS),
      practiceId,
      archived: false,
    });
  } catch (error) {
    throw duplicateError(error);
  }
};

export const updateAct = async (
  practiceId: string,
  id: string,
  data: Partial<IAct>
) => {
  let actData;
  try {
    actData = await Acts.findOneAndUpdate(
      { _id: id, practiceId },
      { $set: pick(data, WRITABLE_ACT_FIELDS) },
      { returnDocument: "after", runValidators: true }
    );
  } catch (error) {
    throw duplicateError(error);
  }
  if (!actData) throw notFound();
};

/**
 * Archives the act (DELETE /acts/:id). Idempotent: an act already archived
 * keeps its first `archivedAt`. Nothing that refers to it changes.
 */
export const archiveAct = async (
  practiceId: string,
  id: string,
  now: Date = new Date()
) => {
  const archived = await Acts.updateOne(
    { _id: id, practiceId, archived: { $ne: true } },
    { $set: { archived: true, archivedAt: now } }
  );
  if (archived.matchedCount === 1) return;
  if (!(await Acts.exists({ _id: id, practiceId }))) throw notFound();
};

/**
 * Restores an archived act (POST /acts/:id/restore). Idempotent: an active
 * act answers the same. 409 when an active act of the practice already has
 * its name (checked first, and enforced by the unique partial index).
 */
export const restoreAct = async (practiceId: string, id: string) => {
  const act = await Acts.findOne(
    { _id: id, practiceId },
    { name: 1, archived: 1 }
  ).lean();
  if (!act) throw notFound();
  if (act.archived !== true) return;

  const taken = () => createHttpError(409, restoreNameTakenMessage(act.name));
  if (
    await Acts.exists({
      practiceId,
      name: act.name,
      _id: { $ne: act._id },
      ...ACTIVE_ACT,
    })
  )
    throw taken();
  try {
    await Acts.updateOne(
      { _id: id, practiceId, archived: true },
      { $set: { archived: false }, $unset: { archivedAt: "" } }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) throw taken();
    throw error;
  }
};
