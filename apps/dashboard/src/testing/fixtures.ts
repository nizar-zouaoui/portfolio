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

export const makeAppointment = (over: Record<string, unknown> = {}) => ({
  _id: "ap000000000000000000001",
  date: "2030-03-05T00:00:00.000Z",
  notes: "First visit, cleaning",
  acts: [{ _id: "x1", id: "a0000000000000000000001", name: "Scaling", teeth: "11" }],
  confirmedPrice: 80,
  paymentStatus: "PENDING",
  ...over,
});
