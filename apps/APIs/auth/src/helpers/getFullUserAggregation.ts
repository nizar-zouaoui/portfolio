import { PipelineStage, Types } from "mongoose";

/**
 * A user with its role and its auths, never with the password hash. With
 * `excludedRoleId`, a user holding that role (GOD) is not found.
 */
const getFullUserAggregation = (
  userId: string,
  excludedRoleId?: string
): PipelineStage[] => [
  {
    $match: {
      _id: new Types.ObjectId(userId),
      ...(excludedRoleId && { roleId: { $ne: excludedRoleId } }),
    },
  },
  {
    $addFields: {
      roleId: { $toObjectId: "$roleId" },
      auths: {
        $map: {
          input: "$auths",
          as: "authId",
          in: { $toObjectId: "$$authId" },
        },
      },
    },
  },
  {
    $lookup: {
      from: "roles",
      localField: "roleId",
      foreignField: "_id",
      as: "role",
    },
  },
  {
    $unwind: "$role",
  },
  {
    $lookup: {
      from: "auths",
      localField: "auths",
      foreignField: "_id",
      as: "auths",
      pipeline: [{ $project: { password: 0 } }],
    },
  },
  {
    $project: {
      _id: 1,
      username: 1,
      email: 1,
      practiceId: 1,
      emailConfirmedAt: 1,
      pendingEmail: 1,
      fullName: 1,
      birthDate: 1,
      phoneNumber: 1,
      createdAt: 1,
      auths: 1,
      role: {
        _id: 1,
        name: 1,
        accessResources: 1,
      },
    },
  },
];
export default getFullUserAggregation;
