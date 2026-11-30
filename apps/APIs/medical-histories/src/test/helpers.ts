/**
 * Shared helpers for the medical-histories API tests: a per-file test
 * database, tokens for the default roles, and act, medical history and
 * appointment factories.
 */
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
import { bearer, tokenForRole } from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import Acts from "models/acts";
import Appointments from "models/appointments";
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
    ]);
  });
  afterAll(() => dropTestDatabase(mongoose));
};

/** Authorization headers for each default role. */
export const as = {
  GOD: () => bearer(tokenForRole(godRole)),
  DOCTOR: () => bearer(tokenForRole(doctorRole)),
  USER: () => bearer(tokenForRole(userRole)),
};

export const unique = () => randomUUID().slice(0, 8);

export const newAct = (overrides: Record<string, unknown> = {}) => ({
  name: `Act ${unique()}`,
  price: 80,
  description: "A dental act",
  ...overrides,
});

export const createAct = (overrides: Record<string, unknown> = {}) =>
  Acts.create(newAct(overrides));

export const createMedicalHistory = () => MedicalHistories.create({});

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
 * BOOKED and made by the practice unless `overrides` say otherwise.
 */
export const createAppointment = async (
  medicalHistoryId: string,
  overrides: Record<string, unknown> = {}
) => {
  const act = await createAct();
  const body = newAppointment([act._id.toString()], overrides);
  const startsAt = new Date(body.startsAt as string);
  const appointment = await Appointments.create({
    endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    status: APPOINTMENT_STATUS.BOOKED,
    source: APPOINTMENT_SOURCE.PRACTICE,
    medicalHistoryId,
    ...body,
  });
  return { appointment, act };
};

export const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);
