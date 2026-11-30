import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import { IAct } from "@nizar-repo/medical-histories-types";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import createHttpError from "http-errors";
import Acts from "models/acts";

/*
 * Every function takes the caller's practice (from the verified token) and
 * reads or writes only that practice's acts. An act of another practice is
 * answered exactly like a missing one: 404 "Act not found".
 */

/** The fields a request may write on an act. */
export const WRITABLE_ACT_FIELDS = [
  "name",
  "price",
  "description",
  "durationMinutes",
  "bookableOnline",
] as const;

/**
 * A duplicate name names `name` only, never `practiceId` (the caller's own
 * practice, which the request did not write).
 */
const duplicateError = (error: unknown) =>
  handleDuplicateFieldsError(error, { hiddenFields: ["practiceId"] });

export const getActsPaginated = async (
  practiceId: string,
  query: PaginationQuery
) => Acts.findPaginated(practiceId, query);

export const getActById = async (practiceId: string, id: string) => {
  const actData = await Acts.findOne({ _id: id, practiceId }).lean();
  if (!actData) {
    throw createHttpError(404, "Act not found");
  }
  return actData;
};

export const addAct = async (practiceId: string, data: IAct) => {
  try {
    await Acts.create({ ...pick(data, WRITABLE_ACT_FIELDS), practiceId });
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
  if (!actData) {
    throw createHttpError(404, "Act not found");
  }
};

export const deleteActData = async (practiceId: string, id: string) => {
  const actData = await Acts.findOneAndDelete({
    _id: id,
    practiceId,
  });
  if (!actData) {
    throw createHttpError(404, "Act not found");
  }
};
