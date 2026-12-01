/**
 * Shared helpers for the practices API tests: a per-file test database,
 * tokens for the default roles (optionally in a practice) and a practice
 * factory.
 */
import { IRole } from "@nizar-repo/auth-types";
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import { bearer, tokenForRole } from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import DoctorApplications from "models/doctorApplications";
import DoctorProfiles from "models/doctorProfiles";
import Practices from "models/practices";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll } from "vitest";

export { default as app } from "app";
export { default as request } from "supertest";

export const BASE = "/api/v1/practices";

export const useTestDatabase = () => {
  beforeAll(async () => {
    await connectTestDatabase(mongoose);
    await Promise.all([
      Practices.init(),
      DoctorApplications.init(),
      DoctorProfiles.init(),
    ]);
  });
  afterAll(() => dropTestDatabase(mongoose));
};

/**
 * Authorization header for an account with `role`, in `practiceId` if
 * given. Its email address is confirmed (what applying needs); the refusal
 * is tested with tokens of its own.
 */
export const authAs = (role: IRole, practiceId?: string) =>
  bearer(tokenForRole(role, { emailConfirmed: true, ...(practiceId ? { practiceId } : {}) }));

/** Authorization headers for each default role, optionally in a practice. */
export const as = {
  GOD: (practiceId?: string) => authAs(godRole, practiceId),
  DOCTOR: (practiceId?: string) => authAs(doctorRole, practiceId),
  USER: (practiceId?: string) => authAs(userRole, practiceId),
};

/** Authorization header for a custom role holding exactly `accessResources`. */
export const customRoleToken = (
  accessResources: { accessPrivilege: string; resource: string }[],
  practiceId?: string
) =>
  authAs(
    { name: `custom-${unique()}`, accessResources: accessResources as IRole["accessResources"] },
    practiceId
  );

export const unique = () => randomUUID().slice(0, 8);

/** A practice saved directly in the database, with a unique slug. */
export const createPractice = (overrides: Record<string, unknown> = {}) => {
  const id = unique();
  return Practices.create({
    name: `Practice ${id}`,
    slug: `practice-${id}`,
    status: PRACTICE_STATUS.ACTIVE,
    ...overrides,
  });
};

export const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);
