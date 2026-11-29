import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import { IAct } from "@nizar-repo/medical-histories-types";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import createHttpError from "http-errors";
import Acts from "models/acts";

/** The fields a request may write on an act. */
export const WRITABLE_ACT_FIELDS = ["name", "price", "description"] as const;

export const getActsPaginated = async (query: PaginationQuery) =>
  Acts.findPaginated(query);

export const getActById = async (id: string) => {
  const actData = await Acts.findById(id).lean();
  if (!actData) {
    throw createHttpError(404, "Act not found");
  }
  return actData;
};

export const addAct = async (data: IAct) => {
  try {
    await Acts.create(pick(data, WRITABLE_ACT_FIELDS));
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};

export const updateAct = async (id: string, data: Partial<IAct>) => {
  let actData;
  try {
    actData = await Acts.findOneAndUpdate(
      { _id: id },
      { $set: pick(data, WRITABLE_ACT_FIELDS) },
      { returnDocument: "after", runValidators: true }
    );
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
  if (!actData) {
    throw createHttpError(404, "Act not found");
  }
};

export const deleteActData = async (id: string) => {
  const actData = await Acts.findOneAndDelete({
    _id: id,
  });
  if (!actData) {
    throw createHttpError(404, "Act not found");
  }
};
