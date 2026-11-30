/* Plain objects shaped like what the APIs answer (JSON, so ids are strings). */

export const paged = <T>(
  items: T[],
  over: Partial<{
    totalCount: number;
    totalPages: number;
    currentPage: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  }> = {}
) => ({
  items,
  totalCount: items.length,
  totalPages: 1,
  currentPage: 1,
  hasNextPage: false,
  hasPreviousPage: false,
  ...over,
});

export const makePatient = (over: Record<string, unknown> = {}) => ({
  _id: "p0000000000000000000001",
  fullName: "Ann O'Brien",
  birthDate: "1990-05-01T00:00:00.000Z",
  phoneNumber: "20123456",
  email: "ann@example.com",
  medicalHistoryId: "mh000000000000000000001",
  ...over,
});

export const makeAct = (over: Record<string, unknown> = {}) => ({
  _id: "a0000000000000000000001",
  name: "Scaling",
  price: 80,
  description: "Removal of plaque and tartar from the teeth, done by hand.",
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

export const makeAppointment = (over: Record<string, unknown> = {}) => ({
  _id: "ap000000000000000000001",
  medicalHistoryId: "mh000000000000000000001",
  startsAt: localIso(2030, 3, 5, 10, 30),
  endsAt: localIso(2030, 3, 5, 11, 0),
  status: "BOOKED",
  source: "PRACTICE",
  notes: "First visit, cleaning",
  acts: [{ _id: "x1", id: "a0000000000000000000001", name: "Scaling", teeth: "11" }],
  confirmedPrice: 80,
  paymentStatus: "PENDING",
  ...over,
});
