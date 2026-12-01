import {
  paginationStages,
  sortStage,
} from "@nizar-repo/shared-types/pagination";
import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { PipelineStage } from "mongoose";

/**
 * One page of the appointments of a medical history of `practiceId`, run on
 * the appointments collection: those whose `practiceId` and
 * `medicalHistoryId` are the given ones (index
 * `{ practiceId: 1, medicalHistoryId: 1, startsAt: -1 }`), each act filled in
 * from the acts OF THE SAME PRACTICE (archived ones too) with its stored
 * `id`, `teeth`, `name` and `price` kept: the stored name and price always
 * win, the act's current ones show only on a legacy entry without them (an
 * act id of another practice is never joined: the entry keeps only what it
 * stores), sorted (default: `startsAt`, newest first).
 */
const getAppointmentsPaginationPipeline = (
  practiceId: string,
  medicalHistoryId: string,
  query: ValidPaginationQuery
): PipelineStage[] => {
  const {
    page,
    limit,
    "sort-direction": sortDirection = SortDirection.desc,
    "sort-field": sortField = "startsAt",
  } = query;

  const pipeline = [
    {
      $match: { practiceId, medicalHistoryId },
    },
    {
      // Convert each `acts.id` to ObjectId
      $addFields: {
        actObjectIds: {
          $map: {
            input: "$acts",
            as: "act",
            in: { $toObjectId: "$$act.id" },
          },
        },
      },
    },
    {
      $lookup: {
        from: "acts",
        localField: "actObjectIds",
        foreignField: "_id",
        // Only acts of the practice can be joined.
        pipeline: [{ $match: { practiceId } }],
        as: "populatedActs",
      },
    },
    {
      $addFields: {
        acts: {
          $map: {
            input: "$acts",
            as: "originalAct",
            in: {
              $mergeObjects: [
                "$$originalAct",
                {
                  $arrayElemAt: [
                    {
                      $filter: {
                        input: "$populatedActs",
                        as: "populated",
                        cond: {
                          $eq: [
                            "$$populated._id",
                            { $toObjectId: "$$originalAct.id" },
                          ],
                        },
                      },
                    },
                    0,
                  ],
                },
                // The name and price stored on the appointment win over the
                // act's current ones (a missing stored value is left out, so
                // a legacy entry shows the act's current value).
                {
                  name: "$$originalAct.name",
                  price: "$$originalAct.price",
                },
              ],
            },
          },
        },
      },
    },
    {
      $project: {
        actObjectIds: 0,
        populatedActs: 0,
        // The booking emails' internal state is never answered.
        mail: 0,
      },
    },
    sortStage(sortField, sortDirection),
    ...paginationStages(page, limit),
  ];

  return pipeline as PipelineStage[];
};

export default getAppointmentsPaginationPipeline;
