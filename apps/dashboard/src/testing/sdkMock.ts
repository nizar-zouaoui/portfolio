import type { Jsonified } from "@nizar-repo/shared-types/json";
import type Api from "sdks";
import { type Mock, vi } from "vitest";

type Sdks = typeof Api;

/**
 * The mock of an SDK method as the dashboard receives it: the APIs answer
 * JSON, so what the mock resolves to has its ids and dates as strings (an
 * SDK's own return type may still name the stored values, ObjectId and Date).
 */
type JsonMock<Method> = Method extends (
  ...args: infer Args
) => Promise<infer Answer>
  ? Mock<(...args: Args) => Promise<Jsonified<Answer>>>
  : never;

type MockedMethods<Sdk, Methods extends keyof Sdk> = {
  [Method in Methods]: JsonMock<Sdk[Method]>;
};

export type ApiMock = {
  authSDK: MockedMethods<Sdks["authSDK"], "classicSignIn" | "classicSignUp">;
  patientsSDK: MockedMethods<
    Sdks["patientsSDK"],
    | "getPatientData"
    | "getPatientDataById"
    | "getPatientMatches"
    | "addPatientData"
    | "updatePatientData"
    | "deletePatientData"
    | "restorePatient"
  >;
  medicalHistoriesSDK: MockedMethods<
    Sdks["medicalHistoriesSDK"],
    | "getActsPaginated"
    | "getActById"
    | "addAct"
    | "updateAct"
    | "deleteActData"
    | "restoreAct"
    | "getMedicalHistoryDataById"
    | "addAppointmentData"
    | "getAppointmentDataById"
    | "updateAppointmentData"
    | "deleteAppointmentData"
    | "getBookingSettings"
    | "saveBookingSettings"
    | "getMyAvailability"
    | "saveMyAvailability"
    | "getMyAvailabilityExceptions"
    | "addAvailabilityException"
    | "deleteAvailabilityException"
    | "getPublicBookingInfo"
    | "getPublicSlots"
    | "getOnlineAppointments"
    | "getCalendarAppointments"
    | "createBooking"
    | "getMyBookings"
    | "cancelMyBooking"
    | "linkBooking"
    | "unlinkMedicalHistory"
    | "unlinkMyRecord"
  >;
  practicesSDK: MockedMethods<
    Sdks["practicesSDK"],
    | "getMyPractice"
    | "updateMyPractice"
    | "getPracticesPaginated"
    | "getPracticeById"
    | "updatePracticeStatus"
    | "createApplication"
    | "getMyApplications"
    | "getApplicationsPaginated"
    | "getApplicationById"
    | "approveApplication"
    | "rejectApplication"
    | "getMyDoctorProfile"
    | "saveMyDoctorProfile"
    | "searchPublicDoctors"
    | "getPublicDoctor"
    | "getPublicDoctorsById"
  >;
  mainApi: { setBearerToken: Mock<Sdks["mainApi"]["setBearerToken"]> };
};

/**
 * Replacement for the `sdks` module: every SDK method is a Vitest mock, so a
 * test decides what each call resolves to and asserts what it was called with.
 * The mocks are typed by the real SDK methods (same arguments, the answer as
 * JSON), so a test cannot resolve one to something the API never answers.
 *
 *   vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
 *
 * and in the test: `const { medicalHistoriesSDK } = sdkMock;`
 */
export const createApiMock = (): ApiMock => ({
  authSDK: {
    classicSignIn: vi.fn(),
    classicSignUp: vi.fn(),
  },
  patientsSDK: {
    getPatientData: vi.fn(),
    getPatientDataById: vi.fn(),
    getPatientMatches: vi.fn(),
    addPatientData: vi.fn(),
    updatePatientData: vi.fn(),
    deletePatientData: vi.fn(),
    restorePatient: vi.fn(),
  },
  medicalHistoriesSDK: {
    getActsPaginated: vi.fn(),
    getActById: vi.fn(),
    addAct: vi.fn(),
    updateAct: vi.fn(),
    deleteActData: vi.fn(),
    restoreAct: vi.fn(),
    getMedicalHistoryDataById: vi.fn(),
    addAppointmentData: vi.fn(),
    getAppointmentDataById: vi.fn(),
    updateAppointmentData: vi.fn(),
    deleteAppointmentData: vi.fn(),
    getBookingSettings: vi.fn(),
    saveBookingSettings: vi.fn(),
    getMyAvailability: vi.fn(),
    saveMyAvailability: vi.fn(),
    getMyAvailabilityExceptions: vi.fn(),
    addAvailabilityException: vi.fn(),
    deleteAvailabilityException: vi.fn(),
    getPublicBookingInfo: vi.fn(),
    getPublicSlots: vi.fn(),
    getOnlineAppointments: vi.fn(),
    getCalendarAppointments: vi.fn(),
    createBooking: vi.fn(),
    getMyBookings: vi.fn(),
    cancelMyBooking: vi.fn(),
    linkBooking: vi.fn(),
    unlinkMedicalHistory: vi.fn(),
    unlinkMyRecord: vi.fn(),
  },
  practicesSDK: {
    getMyPractice: vi.fn(),
    updateMyPractice: vi.fn(),
    getPracticesPaginated: vi.fn(),
    getPracticeById: vi.fn(),
    updatePracticeStatus: vi.fn(),
    createApplication: vi.fn(),
    getMyApplications: vi.fn(),
    getApplicationsPaginated: vi.fn(),
    getApplicationById: vi.fn(),
    approveApplication: vi.fn(),
    rejectApplication: vi.fn(),
    getMyDoctorProfile: vi.fn(),
    saveMyDoctorProfile: vi.fn(),
    searchPublicDoctors: vi.fn(),
    getPublicDoctor: vi.fn(),
    getPublicDoctorsById: vi.fn(),
  },
  mainApi: { setBearerToken: vi.fn() },
});

/** The one set of mocks of the test file: the module's, and what tests import. */
export const sdkMock = createApiMock();

export const sdkModule = () => ({ default: sdkMock });
