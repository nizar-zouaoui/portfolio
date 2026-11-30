import { vi } from "vitest";

/**
 * Replacement for the `sdks` module: every SDK method is a Vitest mock, so a
 * test decides what each call resolves to and asserts what it was called with.
 *
 *   vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
 */
export const createApiMock = () => ({
  authSDK: {
    classicSignIn: vi.fn(),
    classicSignUp: vi.fn(),
    refreshAccessToken: vi.fn(),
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
  updateApiToken: vi.fn(),
});

export const sdkModule = () => {
  const Api = createApiMock();
  return { default: Api, updateApiToken: Api.updateApiToken };
};
