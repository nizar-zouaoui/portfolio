/**
 * Shared helpers for the medical-histories API tests: a per-file test
 * database, tokens for the default roles (in practice A unless said
 * otherwise), and act, medical history and appointment factories (also in
 * practice A by default).
 */
import { IRole } from "@nizar-repo/auth-types";
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import {
  bearer,
  fakeObjectId,
  TEST_PRACTICE_A,
  TEST_PRACTICE_B,
  tokenInPractice,
} from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import Acts from "models/acts";
import Appointments from "models/appointments";
import AvailabilityExceptions from "models/availabilityExceptions";
import AvailabilityRules from "models/availabilityRules";
import BookingSettings from "models/bookingSettings";
import MedicalHistories from "models/medical-histories";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll } from "vitest";

export { default as app } from "app";
export { default as request } from "supertest";

export const BASE = "/api/v1/medical-histories";

export const useTestDatabase = () => {
  beforeAll(async () => {
    await connectTestDatabase(mongoose);
    await Promise.all([
      Acts.init(),
      Appointments.init(),
      MedicalHistories.init(),
      BookingSettings.init(),
      AvailabilityRules.init(),
      AvailabilityExceptions.init(),
    ]);
  });
  afterAll(() => dropTestDatabase(mongoose));
};

/** The practice every token and fixture is in unless a test says otherwise. */
export const PRACTICE_A = TEST_PRACTICE_A;
/** The other practice, whose data practice A must never see (and back). */
export const PRACTICE_B = TEST_PRACTICE_B;

// Accounts in these tests have confirmed their email address (the claim
// online booking needs); the refusals are tested with tokens of their own.
const header = (role: IRole, practiceId: string | null) =>
  bearer(tokenInPractice(role, practiceId, { emailConfirmed: true }));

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

/** A new doctor account id (24 hex), unique in the test process. */
export const newDoctorId = () => fakeObjectId();

/**
 * The Authorization header of the DOCTOR account `userId` in `practiceId`
 * (default PRACTICE_A): the same doctor across requests.
 */
export const asDoctor = (userId: string, practiceId: string | null = PRACTICE_A) =>
  bearer(tokenInPractice(doctorRole, practiceId, { userId, emailConfirmed: true }));

/** A valid act body (its duration is required when an act is created). */
export const newAct = (overrides: Record<string, unknown> = {}) => ({
  name: `Act ${unique()}`,
  price: 80,
  description: "A dental act",
  durationMinutes: 30,
  ...overrides,
});

/** An act saved directly in the database, in PRACTICE_A unless overridden. */
export const createAct = (overrides: Record<string, unknown> = {}) =>
  Acts.create({ practiceId: PRACTICE_A, ...newAct(overrides) });

/** A medical history saved directly, in `practiceId` (default PRACTICE_A). */
export const createMedicalHistory = (practiceId: string = PRACTICE_A) =>
  MedicalHistories.create({ practiceId });

/** A start in the future, so its default status is BOOKED. */
export const FUTURE_START = "2999-12-01T09:30:00.000Z";

/** A valid appointment body for the given act ids. */
export const newAppointment = (
  actIds: string[],
  overrides: Record<string, unknown> = {}
) => ({
  startsAt: FUTURE_START,
  paymentStatus: PAYMENT_STATUS.PENDING,
  confirmedPrice: 120,
  notes: "Check-up",
  acts: actIds.map((id) => ({ id, teeth: "11" })),
  ...overrides,
});

/**
 * An appointment saved directly in `medicalHistoryId`, 30 minutes long,
 * BOOKED, made by the practice and in PRACTICE_A unless `overrides` say
 * otherwise; its act is created in the same practice.
 */
export const createAppointment = async (
  medicalHistoryId: string,
  overrides: Record<string, unknown> = {}
) => {
  const practiceId = (overrides.practiceId as string | undefined) ?? PRACTICE_A;
  const act = await createAct({ practiceId });
  const body = newAppointment([act._id.toString()], overrides);
  const startsAt = new Date(body.startsAt as string);
  const appointment = await Appointments.create({
    endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    status: APPOINTMENT_STATUS.BOOKED,
    source: APPOINTMENT_SOURCE.PRACTICE,
    medicalHistoryId,
    practiceId,
    ...body,
  });
  return { appointment, act };
};

export const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);
