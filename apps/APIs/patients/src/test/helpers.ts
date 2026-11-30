/**
 * Shared helpers for the patients API tests: a per-file test database,
 * tokens for the default roles (in practice A unless said otherwise) and a
 * patient factory (also in practice A by default).
 */
import { IRole } from "@nizar-repo/auth-types";
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  bearer,
  TEST_PRACTICE_A,
  TEST_PRACTICE_B,
  tokenInPractice,
} from "@nizar-repo/route-protection/testing";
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

/** The practice every token and fixture is in unless a test says otherwise. */
export const PRACTICE_A = TEST_PRACTICE_A;
/** The other practice, whose data practice A must never see (and back). */
export const PRACTICE_B = TEST_PRACTICE_B;

const header = (role: IRole, practiceId: string | null) =>
  bearer(tokenInPractice(role, practiceId));

/**
 * Authorization headers for each default role, in PRACTICE_A by default;
 * pass another practice id, or `null` for an account in no practice.
 */
export const as = {
  GOD: (practiceId: string | null = PRACTICE_A) => header(godRole, practiceId),
  DOCTOR: (practiceId: string | null = PRACTICE_A) =>
    header(doctorRole, practiceId),
  USER: (practiceId: string | null = PRACTICE_A) => header(userRole, practiceId),
};

export const unique = () => randomUUID().slice(0, 8);

/**
 * Like `unique`, in letters only (names cannot hold digits) and without
 * losing uniqueness: every hex digit maps to its own letter. Replacing all
 * digits by one letter made two tags equal now and then, and a keyword search
 * for one tag then also found another test's patients.
 */
export const uniqueLetters = () =>
  randomUUID()
    .replace(/-/g, "")
    .slice(0, 12)
    .replace(/[0-9]/g, (digit) => "ghijklmnop"[Number(digit)]);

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

/** A patient saved directly in the database, in PRACTICE_A unless overridden. */
export const createPatient = (overrides: Record<string, unknown> = {}) =>
  Patients.create({
    ...newPatient(),
    medicalHistoryId: randomUUID().replace(/-/g, "").slice(0, 24),
    practiceId: PRACTICE_A,
    ...overrides,
  });

export const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);
