import type {
  HistoryAppointmentAct,
  LeanActDocument,
  LeanAppointmentDocument,
} from "@nizar-repo/medical-histories-types";
import type { LeanAvailabilityExceptionDocument, MedicalHistoryLinkState } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import type { PatientJson } from "@nizar-repo/patients-types";
import type {
  LeanDoctorApplicationDocument,
  LeanDoctorProfileDocument,
  LeanPracticeDocument,
} from "@nizar-repo/practices-types";
import type { Jsonified } from "@nizar-repo/shared-types/json";
import type { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";

/*
 * Complete, typed objects shaped like what the APIs answer: JSON, so ids and
 * dates are strings (Jsonified<...>). Each builder takes the fields a test
 * wants to differ.
 */

export type ActJson = Jsonified<LeanActDocument>;
export type AvailabilityExceptionJson = Jsonified<LeanAvailabilityExceptionDocument>;
export type ApplicationJson = Jsonified<LeanDoctorApplicationDocument>;
export type DoctorProfileJson = Jsonified<LeanDoctorProfileDocument>;
export type PracticeJson = Jsonified<LeanPracticeDocument>;
export type AppointmentJson = Jsonified<LeanAppointmentDocument>;
/** An appointment as a medical history's page lists it (acts with their act's fields). */
export type HistoryAppointmentJson = Jsonified<
  Omit<LeanAppointmentDocument, "acts"> & { acts: HistoryAppointmentAct[] }
>;

export const paged = <T>(
  items: T[],
  over: Partial<Omit<PaginatedResult<T>, "items">> = {}
): PaginatedResult<T> => ({
  items,
  totalCount: items.length,
  totalPages: 1,
  currentPage: 1,
  hasNextPage: false,
  hasPreviousPage: false,
  ...over,
});

export const makePatient = (over: Partial<PatientJson> = {}): PatientJson => ({
  _id: "p0000000000000000000001",
  fullName: "Ann O'Brien",
  birthDate: "1990-05-01T00:00:00.000Z",
  phoneNumber: "20123456",
  email: "ann@example.com",
  medicalHistoryId: "mh000000000000000000001",
  practiceId: "pr000000000000000000001",
  ...over,
});

export const makeAct = (over: Partial<ActJson> = {}): ActJson => ({
  _id: "a0000000000000000000001",
  name: "Scaling",
  price: 80,
  description: "Removal of plaque and tartar from the teeth, done by hand.",
  durationMinutes: 30,
  bookableOnline: false,
  practiceId: "pr000000000000000000001",
  ...over,
});

/**
 * A local date and time as the API answers it (ISO, UTC): what a user in the
 * test's time zone sees as `year-month-day hour:minute`. Months count from 1.
 */
export const localIso = (
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0
) => new Date(year, month - 1, day, hour, minute).toISOString();

/** `iso` plus `minutes`, as an ISO string. */
export const plusMinutes = (iso: string, minutes: number) =>
  new Date(new Date(iso).getTime() + minutes * 60 * 1000).toISOString();

export const makeAppointment = (
  over: Partial<AppointmentJson> = {}
): AppointmentJson => ({
  _id: "ap000000000000000000001",
  medicalHistoryId: "mh000000000000000000001",
  practiceId: "pr000000000000000000001",
  startsAt: localIso(2030, 3, 5, 10, 30),
  endsAt: localIso(2030, 3, 5, 11, 0),
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.PRACTICE,
  notes: "First visit, cleaning",
  acts: [{ id: "a0000000000000000000001", name: "Scaling", teeth: "11" }],
  confirmedPrice: 80,
  paymentStatus: PAYMENT_STATUS.PENDING,
  ...over,
});

export const makeHistoryAppointment = (
  over: Partial<HistoryAppointmentJson> = {}
): HistoryAppointmentJson => ({ ...makeAppointment(), ...over });

/** A page of a medical history's appointments, unlinked unless `link` says so. */
export const historyPage = (
  items: HistoryAppointmentJson[],
  over: Partial<Omit<PaginatedResult<HistoryAppointmentJson>, "items">> & {
    link?: MedicalHistoryLinkState | null;
  } = {}
) => ({ ...paged(items, over), link: null, ...over });

/** A closed period of the doctor's availability. */
export const makeAvailabilityException = (
  over: Partial<AvailabilityExceptionJson> = {}
): AvailabilityExceptionJson => ({
  _id: "e0000000000000000000001",
  practiceId: "pr000000000000000000001",
  doctorId: "d0000000000000000000001",
  fromDate: "2027-01-04",
  toDate: "2027-01-04",
  ...over,
});
