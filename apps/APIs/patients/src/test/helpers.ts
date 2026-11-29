/**
 * Shared helpers for the patients API tests: a per-file test database,
 * tokens for the default roles and a patient factory.
 */
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { bearer, tokenForRole } from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import Patients from "models/patients";
import mongoose from "mongoose";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach } from "vitest";

import { sdkStub } from "./medicalHistoriesSdkStub";

export { default as app } from "app";
export { default as request } from "supertest";
export { sdkStub };

export const BASE = "/api/v1/patients";

export const useTestDatabase = () => {
  beforeAll(async () => {
    await connectTestDatabase(mongoose);
    await Patients.init();
  });
  afterAll(() => dropTestDatabase(mongoose));
  beforeEach(() => sdkStub.reset());
};

/** Authorization headers for each default role. */
export const as = {
  GOD: () => bearer(tokenForRole(godRole)),
  DOCTOR: () => bearer(tokenForRole(doctorRole)),
  USER: () => bearer(tokenForRole(userRole)),
};

export const unique = () => randomUUID().slice(0, 8);

const letters = (text: string) =>
  text.replace(/[0-9]/g, (digit) => "abcdefghij"[Number(digit)]);

/** A valid Tunisian mobile number without the +216 prefix. */
export const phoneNumber = () => `2${randomInt(1000000, 9999999)}`;

/** A valid create body, unique enough not to collide with other tests. */
export const newPatient = (overrides: Record<string, unknown> = {}) => ({
  fullName: `Patient ${letters(unique())}`,
  phoneNumber: phoneNumber(),
  birthDate: "1990-05-17",
  email: `patient-${unique()}@example.test`,
  ...overrides,
});

/** A patient saved directly in the database. */
export const createPatient = (overrides: Record<string, unknown> = {}) =>
  Patients.create({
    ...newPatient(),
    medicalHistoryId: randomUUID().replace(/-/g, "").slice(0, 24),
    ...overrides,
  });

export const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);
