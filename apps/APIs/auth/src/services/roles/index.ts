import { IAccessResource, RoleRouteTypes } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import createHttpError from "http-errors";
import Role from "models/roles";
import User from "models/users";

/** Who is calling, from the token. */
export type Caller = { userId: string; roleName: string };

const DEFAULT_ROLE_NAMES: string[] = Object.values(DEFAULT_ROLES_NAMES);

export const isDefaultRole = (name: string) => DEFAULT_ROLE_NAMES.includes(name);

/** Keeps only the two fields an access resource has. */
const cleanAccessResources = (accessResources: IAccessResource[]) =>
  accessResources.map(({ accessPrivilege, resource }) => ({
    accessPrivilege,
    resource,
  }));

export const createRole = async (
  roleData: RoleRouteTypes["/roles/"]["POST"]["body"]
) => {
  try {
    await Role.create({
      name: roleData.name,
      accessResources: cleanAccessResources(roleData.accessResources),
    });
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};

export const getRoles = async () => Role.find().lean();

export const getRoleById = async (
  roleId: RoleRouteTypes["/roles/:id"]["GET"]["params"]["id"]
) => {
  const role = await Role.findById(roleId).lean();
  if (!role) throw createHttpError(404, "Role Not Found!");
  return role;
};

export const updateRole = async (
  roleId: RoleRouteTypes["/roles/:id"]["PATCH"]["params"]["id"],
  roleData: RoleRouteTypes["/roles/:id"]["PATCH"]["body"]
) => {
  const role = await Role.findById(roleId);
  if (!role) throw createHttpError(404, "Role Not Found!");

  const update = pick(roleData, ["name", "accessResources"]);
  if (role.name === DEFAULT_ROLES_NAMES.GOD)
    throw createHttpError(409, "The GOD role cannot be changed");
  if (
    isDefaultRole(role.name) &&
    update.name !== undefined &&
    update.name !== role.name
  )
    throw createHttpError(409, "Default roles cannot be renamed");

  if (update.name !== undefined) role.name = update.name;
  if (update.accessResources)
    role.set("accessResources", cleanAccessResources(update.accessResources));
  try {
    await role.save();
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};

export const deleteRole = async (
  roleId: RoleRouteTypes["/roles/:id"]["DELETE"]["params"]["id"]
) => {
  const role = await Role.findById(roleId);
  if (!role) throw createHttpError(404, "Role Not Found!");
  if (isDefaultRole(role.name))
    throw createHttpError(409, "Default roles cannot be deleted");
  if (await User.exists({ roleId: role._id.toString() }))
    throw createHttpError(409, "This role is still assigned to users");
  await role.deleteOne();
};

export const assignRole = async (
  { roleId, userId }: RoleRouteTypes["/roles/assign-role"]["POST"]["body"],
  caller: Caller
) => {
  if (userId === caller.userId)
    throw createHttpError(409, "You cannot change your own role");

  const role = await Role.findById(roleId).lean();
  if (!role) throw createHttpError(404, "Role Not Found!");

  const callerIsGod = caller.roleName === DEFAULT_ROLES_NAMES.GOD;
  if (role.name === DEFAULT_ROLES_NAMES.GOD && !callerIsGod)
    throw createHttpError(403, "Only GOD can assign the GOD role");

  const user = await User.findById(userId);
  if (!user) throw createHttpError(404, "User Not Found!");
  if (!callerIsGod) {
    const godRole = await getRoleByName(DEFAULT_ROLES_NAMES.GOD);
    // A GOD account is invisible to anyone else.
    if (user.roleId === godRole._id.toString())
      throw createHttpError(404, "User Not Found!");
  }

  user.roleId = role._id.toString();
  await user.save();
};

/** A default role; its absence is a server fault (the seed creates them). */
export const getRoleByName = async (name: string) => {
  const role = await Role.findOne({ name });
  if (!role) throw createHttpError(500, `Default role ${name} is missing`);
  return role;
};
