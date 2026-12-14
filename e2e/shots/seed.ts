/**
 * The data the screenshot tool photographs: one practice with a working
 * dentist and realistic content, a second one that is still empty, the
 * accounts every state of the apps needs, and (per capture pass) a few
 * throw-away accounts for the screens that change something.
 *
 * Everything goes through the API helpers the end-to-end tests use. Names,
 * phones and dates are fixed (dates are relative to today) so two runs look
 * alike; only the e-mail addresses and passwords are generated, and the
 * passwords are never written anywhere.
 */
import { expect } from "@playwright/test";

import { TEST_ADMIN } from "../src/config";
import { runCollection, withTestServer } from "../src/db";
import { Act, Api, Appointment, decodeToken, Patient, Session } from "../tests/support/api";
import { Account, accountPassword, uniqueId } from "../tests/support/data";

export const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
export const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(Date.now() + offset * DAY));

/** Tunis is UTC+1 all year: "09:30" there is "08:30Z". */
export const tunisInstant = (offset: number, time: string, minutes = 0) => {
  const [hours, mins] = time.split(":").map(Number);
  const start = Date.parse(`${tunisDate(offset)}T00:00:00Z`) + ((hours - 1) * 60 + mins + minutes) * 60_000;
  return new Date(start).toISOString();
};

export type Persona = Account & { userId: string; token: Session };

const account = (label: string, overrides: Partial<Account> = {}): Account => {
  const id = uniqueId();
  return {
    email: `${label}-${id}@example.test`,
    username: `${label}-${id}`.slice(0, 30),
    password: accountPassword(),
    ...overrides,
  };
};

const clinicAddress = (city: string) => ({
  street: "12 Avenue Habib Bourguiba",
  postalCode: "1000",
  city,
  country: "Tunisia",
});

export type Seed = {
  admin: Persona;
  /** The approved dentist of the main practice: everything is filled in. */
  doctor: Persona & {
    slug: string;
    displayName: string;
    practiceName: string;
    patients: Record<string, Patient>;
    acts: Record<string, Act>;
    appointments: Record<string, Appointment>;
    bookingIds: Record<string, string>;
    applicationId: string;
  };
  /** An approved dentist whose practice is brand new and empty. */
  newDoctor: Persona & { practiceName: string };
  /** A patient with bookings, a cancelled one and a linked patient record. */
  patient: Persona;
  /** A dentist whose application waits for the administrator. */
  pending: Persona & { practiceName: string; applicationId: string };
  /** A dentist whose application was rejected, with its reason. */
  rejected: Persona & { practiceName: string; applicationId: string; reason: string };
  /** A patient whose address is not confirmed yet and whose address is very long. */
  unconfirmedPatient: Persona;
  /** A dentist (approved, in a practice) whose address is not confirmed and very long. */
  unconfirmedDoctor: Persona;
  /** Dates (offsets in days from today) the screens refer to. */
  days: { calendar: string; closed: string; bookingPicker: string };
};

/** Marks an account's address as not confirmed (the test database only). */
const unconfirmEmail = async (email: string) =>
  withTestServer(async (connection) => {
    const result = await runCollection(connection, "auth", "users").updateOne(
      { email: email.toLowerCase() },
      { $unset: { emailConfirmedAt: "" } }
    );
    expect(result.matchedCount, `the account of ${email}`).toBe(1);
  });

const signUpConfirmed = async (acc: Account): Promise<Persona> => {
  const anonymous = await Api.create();
  const { token, userId } = await anonymous.signUp(acc);
  await anonymous.dispose();
  return { ...acc, userId, token };
};

/** A confirmed patient with a complete profile (so it can book). */
export const makePatient = async (
  label: string,
  profile: { fullName: string; birthDate: string; phoneNumber: string },
  overrides: Partial<Account> = {}
): Promise<Persona> => {
  const persona = await signUpConfirmed(account(label, overrides));
  const api = await Api.create(persona.token);
  await api.saveMyProfile(profile);
  await api.dispose();
  return persona;
};

/** An account whose address is not confirmed (sign-up sends the confirmation email). */
export const makeUnconfirmedPatient = async (label: string, overrides: Partial<Account> = {}): Promise<Persona> => {
  const acc = account(label, overrides);
  const anonymous = await Api.create();
  const { token, userId } = await anonymous.signUp(acc, { confirmEmail: false });
  await anonymous.dispose();
  return { ...acc, userId, token };
};

const applyDentist = async (
  label: string,
  practiceName: string,
  city: string,
  overrides: Partial<Account> = {}
) => {
  const persona = await signUpConfirmed(account(label, overrides));
  const applicant = await Api.create(persona.token);
  const application = await applicant.apply({
    practiceName,
    address: clinicAddress(city),
    phoneNumber: "+216 71 234 567",
    licenceNumber: `TN-${label.toUpperCase().slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`,
  });
  await applicant.dispose();
  return { persona, applicationId: application._id };
};

const approveDentist = async (admin: Api, label: string, practiceName: string, city: string, overrides = {}) => {
  const { persona, applicationId } = await applyDentist(label, practiceName, city, overrides);
  const approved = await admin.approveApplication(applicationId);
  expect(approved).toMatchObject({ status: "APPROVED", roleGranted: true });
  const anonymous = await Api.create();
  const token = await anonymous.login(persona.email, persona.password);
  await anonymous.dispose();
  return { persona: { ...persona, token } as Persona, applicationId };
};

const PATIENTS: { key: string; fullName: string; phone: string; birthDate: string; email?: string }[] = [
  { key: "leila", fullName: "Leila Trabelsi", phone: "21234567", birthDate: "1988-03-14", email: "leila.trabelsi@example.test" },
  { key: "karim", fullName: "Karim Mansour", phone: "22345678", birthDate: "1975-11-02" },
  { key: "sonia", fullName: "Sonia Jebali", phone: "23456789", birthDate: "1994-07-21", email: "sonia.jebali@example.test" },
  { key: "youssef", fullName: "Youssef Khelifi", phone: "24567890", birthDate: "2001-01-30" },
  { key: "ines", fullName: "Ines Gharbi", phone: "25678901", birthDate: "1982-09-09" },
  { key: "mehdi", fullName: "Mehdi Ben Ali", phone: "26789012", birthDate: "1969-05-17" },
  { key: "nour", fullName: "Nour Hamdi", phone: "27890123", birthDate: "2010-12-05" },
  { key: "rania", fullName: "Rania Bouazizi", phone: "28901234", birthDate: "1991-04-26" },
  {
    key: "long",
    fullName: "Mohamed Amine Ben Abdelkader El Ouaer",
    phone: "29012345",
    birthDate: "1979-08-08",
    email: "mohamed.amine.ben.abdelkader.el.ouaer@clinique-dentaire-du-lac.example.test",
  },
  { key: "hatem", fullName: "Hatem Cherif", phone: "20123456", birthDate: "1965-02-11" },
  // The people who also have an account (their profile matches the record).
  { key: "nadia", fullName: "Nadia Ferchichi", phone: "52123456", birthDate: "1990-04-17" },
  { key: "salma", fullName: "Salma Dridi", phone: "53123456", birthDate: "1986-10-03" },
];

export const seed = async (log: (message: string) => void): Promise<Seed> => {
  const anonymous = await Api.create();
  const adminSession = await anonymous.login(TEST_ADMIN.email, TEST_ADMIN.password);
  const adminApi = await Api.create(adminSession);
  const admin: Persona = {
    email: TEST_ADMIN.email,
    username: TEST_ADMIN.username,
    password: TEST_ADMIN.password,
    userId: decodeToken(adminSession).userId,
    token: adminSession,
  };

  // ------------------------------------------------------------ the dentist
  log("the main dentist and its practice");
  const practiceName = "Clinique Dentaire du Lac";
  const displayName = "Amira Ben Salah";
  const { persona: doctorPersona, applicationId } = await approveDentist(
    adminApi,
    "dr-amira",
    practiceName,
    "Tunis"
  );
  const doctorApi = await Api.create(doctorPersona.token);
  await doctorApi.saveMyWeek(
    [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "17:00" }))
  );
  await doctorApi.saveBookingSettings({
    timezone: TIME_ZONE,
    horizonDays: 60,
    minNoticeMinutes: 120,
    cancellationDeadlineHours: 24,
    onlineBookingEnabled: true,
  });
  const closed = tunisDate(8);
  await doctorApi.post("/medical-histories/availability/mine/exceptions", {
    fromDate: closed,
    toDate: closed,
    reason: "Training day",
  });
  const profile = await doctorApi.put("/practices/doctor-profiles/mine", {
    displayName,
    title: "Dr.",
    specialities: ["General dentistry", "Orthodontics"],
    languages: ["French", "Arabic", "English"],
    bio: "Gentle, careful dentistry for the whole family. Thirteen years of practice in Tunis, with a particular interest in children's first visits and in orthodontic care for teenagers.",
    isListed: true,
  });
  expect(profile.ok(), await profile.text()).toBe(true);
  const slug = ((await profile.json()) as { slug: string }).slug;

  const acts: Record<string, Act> = {};
  for (const definition of [
    { key: "checkup", name: "Check-up and cleaning", description: "A routine check of the teeth and gums with a scale and polish.", price: 40, durationMinutes: 30, bookable: true },
    { key: "filling", name: "Filling", description: "Removal of decay and a tooth-coloured composite filling.", price: 70, durationMinutes: 60, bookable: true },
    { key: "root", name: "Root canal treatment", description: "Treatment of an infected tooth root, one or two sessions.", price: 250, durationMinutes: 90, bookable: false },
    { key: "whitening", name: "Teeth whitening", description: "Professional whitening in the chair, about one hour.", price: 180, durationMinutes: 60, bookable: false },
  ]) {
    const act = await doctorApi.createAct({
      name: definition.name,
      description: definition.description,
      price: definition.price,
      durationMinutes: definition.durationMinutes,
    });
    if (definition.bookable) await doctorApi.updateAct(act._id, { bookableOnline: true });
    acts[definition.key] = act;
  }
  // An archived act, so the "Show archived" switch has something to show.
  const retired = await doctorApi.createAct({
    name: "Fluoride varnish (old price list)",
    description: "A fluoride varnish for children, replaced by the new check-up.",
    price: 15,
    durationMinutes: 15,
  });
  await doctorApi.delete(`/medical-histories/acts/${retired._id}`);

  log("patients and appointments");
  const patients: Record<string, Patient> = {};
  for (const entry of PATIENTS) {
    patients[entry.key] = await doctorApi.createPatient({
      fullName: entry.fullName,
      phoneNumber: entry.phone,
      birthDate: entry.birthDate,
      ...(entry.email && { email: entry.email }),
    });
  }
  const archivedResponse = await doctorApi.delete(`/patients/patients/${patients.hatem._id}`);
  expect(archivedResponse.ok(), "archive a patient").toBe(true);

  const appointments: Record<string, Appointment> = {};
  const add = async (
    key: string,
    patient: string,
    when: { offset: number; time: string; minutes: number },
    options: {
      status: Appointment["status"];
      paymentStatus: Appointment["paymentStatus"];
      price: number;
      notes?: string;
      acts: { id: string; teeth?: string }[];
    }
  ) => {
    appointments[key] = await doctorApi.createAppointment(patients[patient].medicalHistoryId, {
      startsAt: tunisInstant(when.offset, when.time),
      endsAt: tunisInstant(when.offset, when.time, when.minutes),
      status: options.status,
      paymentStatus: options.paymentStatus,
      confirmedPrice: options.price,
      ...(options.notes && { notes: options.notes }),
      acts: options.acts,
    });
  };
  // Leila has one appointment of every status.
  await add("leila-done", "leila", { offset: -30, time: "10:00", minutes: 60 }, {
    status: "COMPLETED", paymentStatus: "PAID", price: 140,
    notes: "Two fillings, upper left. Local anaesthetic, no complications.",
    acts: [{ id: acts.filling._id, teeth: "26" }, { id: acts.filling._id, teeth: "27" }],
  });
  await add("leila-free", "leila", { offset: -14, time: "11:00", minutes: 30 }, {
    status: "COMPLETED", paymentStatus: "FREE", price: 0, notes: "Control visit after the fillings.",
    acts: [{ id: acts.checkup._id }],
  });
  await add("leila-noshow", "leila", { offset: -7, time: "15:00", minutes: 30 }, {
    status: "NO_SHOW", paymentStatus: "PENDING", price: 40, acts: [{ id: acts.checkup._id }],
  });
  await add("leila-cancelled", "leila", { offset: -3, time: "09:30", minutes: 30 }, {
    status: "CANCELLED", paymentStatus: "PENDING", price: 40, notes: "Patient called to cancel.",
    acts: [{ id: acts.checkup._id }],
  });
  await add("leila-booked", "leila", { offset: 2, time: "14:00", minutes: 60 }, {
    status: "BOOKED", paymentStatus: "PENDING", price: 70, notes: "Filling on 36.",
    acts: [{ id: acts.filling._id, teeth: "36" }],
  });
  await add("karim-booked", "karim", { offset: 1, time: "10:00", minutes: 90 }, {
    status: "BOOKED", paymentStatus: "PENDING", price: 250, notes: "Second session of the root canal.",
    acts: [{ id: acts.root._id, teeth: "46" }],
  });
  await add("sonia-booked", "sonia", { offset: 2, time: "11:30", minutes: 60 }, {
    status: "BOOKED", paymentStatus: "PAID", price: 180, acts: [{ id: acts.whitening._id }],
  });
  await add("mehdi-booked", "mehdi", { offset: 3, time: "15:00", minutes: 30 }, {
    status: "BOOKED", paymentStatus: "PENDING", price: 40, acts: [{ id: acts.checkup._id }],
  });
  await add("ines-done", "ines", { offset: -2, time: "16:00", minutes: 30 }, {
    status: "COMPLETED", paymentStatus: "PENDING", price: 40, acts: [{ id: acts.checkup._id }],
  });
  // Today's work for the dashboard's Home: one done this morning, one later today.
  await add("sonia-today", "sonia", { offset: 0, time: "09:30", minutes: 30 }, {
    status: "COMPLETED", paymentStatus: "PAID", price: 40, acts: [{ id: acts.checkup._id }],
  });
  await add("mehdi-today", "mehdi", { offset: 0, time: "16:30", minutes: 60 }, {
    status: "BOOKED", paymentStatus: "PENDING", price: 70, notes: "Filling on 16.",
    acts: [{ id: acts.filling._id, teeth: "16" }],
  });
  // The record of the patient who also has an account: a past filling with a private note.
  await add("nadia-done", "nadia", { offset: -20, time: "12:00", minutes: 60 }, {
    status: "COMPLETED", paymentStatus: "PAID", price: 70, notes: "Private note: nervous, offer a break.",
    acts: [{ id: acts.filling._id, teeth: "36" }],
  });

  // ----------------------------------------------------- the patient accounts
  log("patient accounts and online bookings");
  const patient = await makePatient("nadia", { fullName: "Nadia Ferchichi", birthDate: "1990-04-17", phoneNumber: "+216 52 123 456" });
  const omar = await makePatient("omar", { fullName: "Omar Zouari", birthDate: "1983-06-30", phoneNumber: "+216 54 987 654" });
  const salma = await makePatient("salma", { fullName: "Salma Dridi", birthDate: "1986-10-03", phoneNumber: "+216 53 123 456" });
  const doctorId = decodeToken(doctorPersona.token).userId;
  const book = async (who: Persona, person: { fullName: string; birthDate: string; phoneNumber: string }, actKey: string, offset: number, time: string, note: string) => {
    const api = await Api.create(who.token);
    const response = await api.post("/medical-histories/bookings", {
      doctorId,
      actId: acts[actKey]._id,
      startsAt: tunisInstant(offset, time),
      patient: person,
      patientNote: note,
    });
    expect(response.status(), await response.text()).toBe(201);
    await api.dispose();
  };
  const nadiaPerson = { fullName: "Nadia Ferchichi", birthDate: "1990-04-17", phoneNumber: "+216 52 123 456" };
  await book(patient, nadiaPerson, "checkup", 2, "09:00", "First visit, I have a sensitive tooth.");
  await book(patient, nadiaPerson, "checkup", 3, "09:00", "Cannot make it, sorry.");
  await book(patient, nadiaPerson, "filling", 4, "09:00", "");
  await book(omar, { fullName: "Omar Zouari", birthDate: "1983-06-30", phoneNumber: "+216 54 987 654" }, "checkup", 2, "10:00", "Please call me before.");
  await book(salma, { fullName: "Salma Dridi", birthDate: "1986-10-03", phoneNumber: "+216 53 123 456" }, "checkup", 2, "10:30", "");
  await book(salma, { fullName: "Salma Dridi", birthDate: "1986-10-03", phoneNumber: "+216 53 123 456" }, "checkup", 5, "09:00", "Second visit.");

  // The patient cancels one of its own bookings.
  {
    const api = await Api.create(patient.token);
    const mine = await api.myBookings();
    const target = (mine.items as { id: string; startsAt: string }[]).find((item) => item.startsAt === tunisInstant(3, "09:00"));
    expect(target, "the booking to cancel").toBeTruthy();
    const cancelled = await api.post(`/medical-histories/bookings/${target!.id}/cancel`);
    expect(cancelled.ok(), await cancelled.text()).toBe(true);
    await api.dispose();
  }

  // The dentist links the patient account's bookings to its record.
  const bookingIds: Record<string, string> = {};
  {
    const online = await doctorApi.onlineAppointments({ limit: 50 });
    for (const item of online.items) {
      const key = `${item.patientSnapshot?.fullName ?? "?"}@${item.startsAt}`;
      bookingIds[key] = item._id;
    }
    for (const item of online.items.filter((entry) => entry.patientSnapshot?.fullName === "Nadia Ferchichi")) {
      const linked = await doctorApi.post(`/medical-histories/appointments/${item._id}/link`, {
        medicalHistoryId: patients.nadia.medicalHistoryId,
      });
      expect(linked.ok(), await linked.text()).toBe(true);
    }
  }

  // ---------------------------------------------------------- other dentists
  log("the empty practice, a pending and a rejected application");
  const { persona: newDoctorPersona } = await approveDentist(adminApi, "dr-hedi", "Cabinet Dentaire Mejri", "Sfax");
  const pending = await applyDentist("dr-sana", "Cabinet Sourire de Carthage", "Carthage");
  const rejectedApplicant = await applyDentist("dr-walid", "Smile Studio Sousse", "Sousse");
  const reason = "The licence number could not be found in the dentists' register. Please check it and apply again.";
  const rejection = await adminApi.post(`/practices/applications/${rejectedApplicant.applicationId}/reject`, { reason });
  expect(rejection.ok(), await rejection.text()).toBe(true);

  // ----------------------------------------------- unconfirmed, long addresses
  log("accounts with a long, unconfirmed address");
  const longHost = "clinique-dentaire-du-grand-tunis.example.test";
  const unconfirmedPatient = await makeUnconfirmedPatient("patient", {
    email: `amel.ben.abdallah.el.hamrouni.${uniqueId()}@${longHost}`,
    username: `amel-ben-abdallah-${uniqueId().slice(-5)}`,
  });
  const unconfirmedDoctorApproved = await approveDentist(
    adminApi,
    "dr-mohamed",
    "Cabinet du Docteur Mohamed Amine Ben Abdelkader",
    "Monastir",
    {
      email: `dr.mohamed.amine.ben.abdelkader.${uniqueId()}@${longHost}`,
      username: `dr-mohamed-ben-abdelkader-${uniqueId().slice(-3)}`.slice(0, 30),
    }
  );
  await unconfirmEmail(unconfirmedDoctorApproved.persona.email);

  await Promise.all([anonymous.dispose(), adminApi.dispose(), doctorApi.dispose()]);
  return {
    admin,
    doctor: {
      ...doctorPersona,
      slug,
      displayName,
      practiceName,
      patients,
      acts,
      appointments,
      bookingIds,
      applicationId,
    },
    newDoctor: { ...newDoctorPersona, practiceName: "Cabinet Dentaire Mejri" },
    patient,
    pending: { ...pending.persona, practiceName: "Cabinet Sourire de Carthage", applicationId: pending.applicationId },
    rejected: {
      ...rejectedApplicant.persona,
      practiceName: "Smile Studio Sousse",
      applicationId: rejectedApplicant.applicationId,
      reason,
    },
    unconfirmedPatient,
    unconfirmedDoctor: unconfirmedDoctorApproved.persona,
    days: { calendar: tunisDate(2), closed, bookingPicker: tunisDate(5) },
  };
};
