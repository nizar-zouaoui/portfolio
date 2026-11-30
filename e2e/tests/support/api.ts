/**
 * The APIs, called through the gateway exactly as the browser calls them.
 * Used for set-up that is not the subject of a test (an administrator
 * granting a role, data a list needs) and for checking server-side effects.
 */
import { APIRequestContext, expect, request } from "@playwright/test";
import { createHash } from "node:crypto";

import { Account } from "./data";
import { apiUrl } from "../../src/config";

/** The browser sends the SHA-256 hex digest of the typed password (D11). */
export const passwordDigest = (password: string) =>
  createHash("sha256").update(password).digest("hex");

export type TokenPayload = {
  userId: string;
  email: string;
  role: { name: string; accessResources: { resource: string; accessPrivilege: string }[] };
  practiceId?: string;
};

export const decodeToken = (token: string): TokenPayload =>
  JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as TokenPayload;

export type Patient = {
  _id: string;
  fullName: string;
  phoneNumber: string;
  birthDate: string;
  email?: string;
  medicalHistoryId: string;
  /** Archived instead of deleted (build step 6b). */
  archived?: boolean;
};
export type Act = { _id: string; name: string; description: string; price: number; archived?: boolean };
export type Appointment = {
  _id: string;
  medicalHistoryId: string;
  startsAt: string;
  endsAt: string;
  status: "BOOKED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
  source: "ONLINE" | "PRACTICE";
  notes?: string;
  paymentStatus: "PENDING" | "PAID" | "FREE";
  confirmedPrice: number;
  /** Each act with the name and price it was put on the appointment with. */
  acts: { id: string; teeth?: string; name?: string; price?: number }[];
};
export type Practice = {
  _id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED";
  address?: { street?: string; postalCode?: string; city?: string; country?: string };
  phoneNumber?: string;
};
export type DoctorApplication = {
  _id: string;
  userId: string;
  applicantEmail: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  practiceName: string;
  address: { street?: string; postalCode?: string; city: string; country?: string };
  phoneNumber: string;
  licenceNumber: string;
  rejectionReason?: string;
  practiceId?: string;
  roleGranted: boolean;
};
export type PublicDoctor = {
  doctorId: string;
  slug: string;
  displayName: string;
  title?: string;
  specialities: string[];
  languages: string[];
  bio?: string;
  practice: {
    name: string;
    slug: string;
    city?: string;
    street?: string;
    postalCode?: string;
    country?: string;
    phoneNumber?: string;
  };
};
type Page<T> = { items: T[]; totalCount: number };

export class Api {
  private constructor(private readonly context: APIRequestContext) {}

  static async create(token?: string) {
    const context = await request.newContext({
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: token ? { authorization: `Bearer ${token}` } : {},
    });
    return new Api(context);
  }

  dispose() {
    return this.context.dispose();
  }

  get(path: string, params?: Record<string, string | number>) {
    return this.context.get(`${apiUrl()}${path}`, { params });
  }

  post(path: string, data?: unknown) {
    return this.context.post(`${apiUrl()}${path}`, { data });
  }

  put(path: string, data?: unknown) {
    return this.context.put(`${apiUrl()}${path}`, { data });
  }

  patch(path: string, data?: unknown) {
    return this.context.patch(`${apiUrl()}${path}`, { data });
  }

  delete(path: string) {
    return this.context.delete(`${apiUrl()}${path}`);
  }

  private async ok<T>(responsePromise: ReturnType<APIRequestContext["get"]>): Promise<T> {
    const response = await responsePromise;
    expect(response.ok(), `${response.url()} answered ${response.status()}: ${await response.text()}`).toBe(true);
    const text = await response.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as T;
    }
  }

  // ------------------------------------------------------------ accounts ---

  async signUp(account: Account) {
    const { accessToken } = await this.ok<{ accessToken: string }>(
      this.post("/auth/auth/classic/sign-up", {
        email: account.email,
        username: account.username,
        password: passwordDigest(account.password),
      })
    );
    return { token: accessToken, userId: decodeToken(accessToken).userId };
  }

  async login(email: string, password: string) {
    const { accessToken } = await this.ok<{ accessToken: string }>(
      this.post("/auth/auth/classic/login", { email, password: passwordDigest(password) })
    );
    return accessToken;
  }

  /** As an administrator: gives a user one of the seeded roles. */
  async assignRole(userId: string, roleName: "DOCTOR" | "USER") {
    const roles = await this.ok<{ _id: string; name: string }[] | Page<{ _id: string; name: string }>>(
      this.get("/auth/roles")
    );
    const list = Array.isArray(roles) ? roles : roles.items;
    const role = list.find((r) => r.name === roleName);
    expect(role, `role ${roleName} exists`).toBeTruthy();
    await this.ok(this.post("/auth/roles/assign-role", { userId, roleId: role!._id }));
  }

  /** As an administrator: sets (or, with null, clears) a user's practice. */
  async setPractice(userId: string, practiceId: string | null) {
    await this.ok(this.patch(`/auth/users/${userId}`, { practiceId }));
  }

  // ----------------------------------------------------------- practices ---

  /** The caller's own practice. */
  myPractice() {
    return this.ok<Practice>(this.get("/practices/practices/mine"));
  }

  /** As a member: changes the caller's own practice. */
  async updateMyPractice(body: Partial<Pick<Practice, "name" | "address" | "phoneNumber">>) {
    await this.ok(this.patch("/practices/practices/mine", body));
  }

  /** As an administrator: one practice by id. */
  practice(id: string) {
    return this.ok<Practice>(this.get(`/practices/practices/${id}`));
  }

  /** As an administrator: suspends or reactivates a practice. */
  async setPracticeStatus(id: string, status: Practice["status"]) {
    await this.ok(this.patch(`/practices/practices/${id}/status`, { status }));
  }

  // ------------------------------------------------- doctor applications ---

  /** The caller's own applications, newest first. */
  myApplications() {
    return this.ok<DoctorApplication[]>(this.get("/practices/applications/mine"));
  }

  /** As an administrator: applications, paginated, optionally of one status. */
  applications(query: Record<string, string | number>) {
    return this.ok<Page<DoctorApplication>>(this.get("/practices/applications", query));
  }

  /** As an administrator: practices whose name, slug or city match. */
  findPractices(keyword: string) {
    return this.ok<Page<Practice>>(this.get("/practices/practices", { keyword, limit: 100 }));
  }

  /** As an administrator: one application by id. */
  application(id: string) {
    return this.ok<DoctorApplication>(this.get(`/practices/applications/${id}`));
  }

  /** As any account: applies to become a doctor with a new practice. */
  apply(body: {
    practiceName: string;
    address: { city: string; street?: string; postalCode?: string; country?: string };
    phoneNumber: string;
    licenceNumber: string;
  }) {
    return this.ok<DoctorApplication>(this.post("/practices/applications", body));
  }

  /** As an administrator: approves an application (creates the practice, grants the role). */
  approveApplication(id: string) {
    return this.ok<DoctorApplication>(this.post(`/practices/applications/${id}/approve`));
  }

  // ----------------------------------------------------- doctor profiles ---

  /** Public, no token needed: the doctor search. */
  publicDoctors(query: Record<string, string | number>) {
    return this.ok<Page<PublicDoctor>>(this.get("/practices/public/doctors", query));
  }

  /** Public, no token needed: one doctor page (the raw response, 404 included). */
  publicDoctor(slug: string) {
    return this.get(`/practices/public/doctors/${encodeURIComponent(slug)}`);
  }

  /** Public, no token needed: a doctor's booking information (raw response, 404 included). */
  publicBookingInfo(doctorId: string) {
    return this.get(`/medical-histories/public/doctors/${encodeURIComponent(doctorId)}/booking-info`);
  }

  /** Public, no token needed: a doctor's free slots (raw response, 404 included). */
  publicSlots(doctorId: string, query: Record<string, string | number>) {
    return this.get(`/medical-histories/public/doctors/${encodeURIComponent(doctorId)}/slots`, query);
  }

  /** Public, no token needed: the visible doctors among these account ids. */
  publicDoctorsById(ids: string[]) {
    return this.ok<PublicDoctor[]>(this.get("/practices/public/doctors-by-id", { ids: ids.join(",") }));
  }

  /** As a doctor: saves (and lists or not) the caller's own public profile. */
  saveMyDoctorProfile(body: { displayName: string; title?: string; isListed: boolean }) {
    return this.ok<PublicDoctor & { isListed: boolean }>(
      this.put("/practices/doctor-profiles/mine", { specialities: [], languages: [], ...body })
    );
  }

  /** As a doctor: replaces the caller's weekly working hours. */
  async saveMyWeek(rules: { weekday: number; startTime: string; endTime: string }[]) {
    await this.ok(this.put("/medical-histories/availability/mine", { rules }));
  }

  /** As a practice member: saves every booking setting. */
  async saveBookingSettings(body: {
    timezone: string;
    slotMinutes: number;
    horizonDays: number;
    minNoticeMinutes: number;
    cancellationDeadlineHours: number;
    onlineBookingEnabled: boolean;
  }) {
    await this.ok(this.put("/medical-histories/booking-settings", body));
  }

  /** As a practice member: the practice's online bookings, upcoming first. */
  onlineAppointments(query: Record<string, string | number> = {}) {
    return this.ok<{
      items: {
        _id: string;
        status: string;
        startsAt: string;
        patientSnapshot?: { fullName: string; phoneNumber: string };
        medicalHistoryId?: string;
        linked: boolean;
      }[];
      totalCount: number;
    }>(this.get("/medical-histories/appointments/online", query));
  }

  /** As any account: saves the account's own profile (name, birth date, phone). */
  async saveMyProfile(body: { fullName: string; birthDate: string; phoneNumber: string }) {
    await this.ok(this.patch("/auth/users/me", body));
  }

  /** As any account: its own appointments, as the patient sees them (raw JSON text included). */
  async myBookings() {
    const response = await this.get("/medical-histories/bookings/mine", { limit: 50 });
    expect(response.status()).toBe(200);
    const text = await response.text();
    return { text, ...(JSON.parse(text) as { items: Record<string, unknown>[]; totalCount: number }) };
  }

  /** The caller's own doctor profile. */
  myDoctorProfile() {
    return this.ok<PublicDoctor & { isListed: boolean; userId: string; practiceId: string }>(
      this.get("/practices/doctor-profiles/mine")
    );
  }

  // ------------------------------------------------------------ patients ---

  async createPatient(patient: {
    fullName: string;
    phoneNumber: string;
    birthDate: string;
    email?: string;
  }): Promise<Patient> {
    await this.ok(this.post("/patients/patients", patient));
    return this.findPatient(patient.fullName);
  }

  async createPatients(patients: { fullName: string; phoneNumber: string; birthDate: string }[]) {
    await this.ok(this.post("/patients/patients/bulk", patients));
  }

  async findPatients(keyword: string) {
    return this.ok<Page<Patient>>(this.get("/patients/patients", { keyword, limit: 100 }));
  }

  async findPatient(fullName: string): Promise<Patient> {
    const { items } = await this.findPatients(fullName);
    const patient = items.find((p) => p.fullName === fullName);
    expect(patient, `patient ${fullName} exists`).toBeTruthy();
    return patient!;
  }

  // ---------------------------------------------------------------- acts ---

  async createAct(act: { name: string; description: string; price: number }): Promise<Act> {
    await this.ok(this.post("/medical-histories/acts", act));
    return this.findAct(act.name);
  }

  /** As a practice member: changes an act (for example its booking fields). */
  async updateAct(id: string, body: Record<string, unknown>) {
    await this.ok(this.patch(`/medical-histories/acts/${id}`, body));
  }

  async findActs(keyword: string) {
    return this.ok<Page<Act>>(this.get("/medical-histories/acts", { keyword, limit: 100 }));
  }

  async findAct(name: string): Promise<Act> {
    const { items } = await this.findActs(name);
    const act = items.find((a) => a.name === name);
    expect(act, `act ${name} exists`).toBeTruthy();
    return act!;
  }

  // -------------------------------------------------------- appointments ---

  /** `endsAt` defaults to 30 minutes after `startsAt`, `status` to the API's choice. */
  async createAppointment(
    medicalHistoryId: string,
    appointment: Omit<Appointment, "_id" | "medicalHistoryId" | "source" | "endsAt" | "status"> &
      Partial<Pick<Appointment, "endsAt" | "status">>
  ): Promise<Appointment> {
    await this.ok(this.post(`/medical-histories/appointments/${medicalHistoryId}`, appointment));
    const { items } = await this.appointments(medicalHistoryId);
    expect(items.length).toBeGreaterThan(0);
    return items[0];
  }

  appointments(medicalHistoryId: string) {
    return this.ok<Page<Appointment>>(
      this.get(`/medical-histories/medical-histories/${medicalHistoryId}`, { limit: 100 })
    );
  }

  appointment(id: string) {
    return this.ok<Appointment>(this.get(`/medical-histories/appointments/${id}`));
  }
}
