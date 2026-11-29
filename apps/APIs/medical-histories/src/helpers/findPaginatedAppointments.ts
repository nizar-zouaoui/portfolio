import {
  paginationStages,
  sortStage,
} from "@nizar-repo/shared-types/pagination";
import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { PipelineStage, Types } from "mongoose";

const getAppointmentsPaginationPipeline = (
  medicalHistoryId: string,
  query: ValidPaginationQuery
): PipelineStage[] => {
  const {
    page,
    limit,
    "sort-direction": sortDirection = SortDirection.desc,
    "sort-field": sortField = "date",
  } = query;

  const pipeline = [
    {
      $match: {
        _id: new Types.ObjectId(medicalHistoryId),
      },
    },
    {
      $addFields: {
        appointmentObjectIds: {
          $map: {
            input: "$appointmentIds",
            as: "id",
            in: { $toObjectId: "$$id" },
          },
        },
      },
    },
    {
      $lookup: {
        from: "appointments",
        localField: "appointmentObjectIds",
        foreignField: "_id",
        as: "appointments",
      },
    },
    {
      $unwind: "$appointments",
    },
    {
      // Convert each `acts.id` to ObjectId
      $addFields: {
        "appointments.actObjectIds": {
          $map: {
            input: "$appointments.acts",
            as: "act",
            in: { $toObjectId: "$$act.id" },
          },
        },
      },
    },
    {
      $lookup: {
        from: "acts",
        localField: "appointments.actObjectIds",
        foreignField: "_id",
        as: "appointments.populatedActs",
      },
    },
    {
      $addFields: {
        "appointments.acts": {
          $map: {
            input: "$appointments.acts",
            as: "originalAct",
            in: {
              $mergeObjects: [
                "$$originalAct",
                {
                  $arrayElemAt: [
                    {
                      $filter: {
                        input: "$appointments.populatedActs",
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
      $replaceRoot: {
        newRoot: "$appointments",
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
