import {
  paginationStages,
  sortStage,
} from "@nizar-repo/shared-types/pagination";
import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { PipelineStage } from "mongoose";

/**
 * One page of the appointments of a medical history, run on the appointments
 * collection: those whose `medicalHistoryId` is the given id (index
 * `{ medicalHistoryId: 1, startsAt: -1 }`), each act filled in from the acts
 * collection with its stored `id` and `teeth` kept, sorted (default:
 * `startsAt`, newest first).
 */
const getAppointmentsPaginationPipeline = (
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
      $match: { medicalHistoryId },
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
      },
    },
    sortStage(sortField, sortDirection),
    ...paginationStages(page, limit),
  ];

  return pipeline as PipelineStage[];
};

export default getAppointmentsPaginationPipeline;
