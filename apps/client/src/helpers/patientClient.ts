/**
 * The browser's side of the profile and of booking.
 *
 * - Calls for the signed-in account go to this app's own routes
 *   (/api/profile, /api/bookings, /api/bookings/:id/cancel,
 *   /api/bookings/:id/unlink), which add the
 *   session's token on the server: the browser never holds it. A 401 is
 *   retried once after a renewal, then the visitor goes to the login page
 *   (helpers/sessionFetch).
 * - Public data (free times, doctor names) is read straight from the
 *   gateway's public routes, without any token, so the gateway's per-visitor
 *   rate limit applies to each visitor.
 */
import {
  PatientAppointment,
  PatientAppointmentsPage,
  toPatientAppointment,
  toPatientAppointmentsPage,
} from "./booking";
import { PublicDoctor, toPublicDoctor } from "./doctors";
import { Profile, toProfile } from "./profile";
import { fetchWithSession } from "./sessionFetch";

export const PROFILE_ROUTE = "/api/profile";
export const BOOKINGS_ROUTE = "/api/bookings";
/** The gateway's public routes, on this origin. */
export const PUBLIC_BOOKING_BASE = "/api/v1/medical-histories/public/doctors";
export const PUBLIC_DOCTORS_BY_ID = "/api/v1/practices/public/doctors-by-id";
/** At most this many ids in one doctor lookup (the API's limit). */
export const DOCTORS_BY_ID_MAX = 20;

type ErrorBody = {
  message?: unknown;
  code?: unknown;
  fields?: { path?: unknown; msg?: unknown }[];
};

/** A failed call: its status, the API's message and its field errors by path. */
export type Failure = {
  ok: false;
  status: number;
  message: string;
  code?: string;
  fields: Record<string, string>;
};
export type Result<T> = { ok: true; value: T } | Failure;

const CONNECTION_MESSAGE = "The request could not be sent: check your connection and try again.";

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

export const toFailure = (status: number, body: unknown): Failure => {
  const { message, code, fields } = (body && typeof body === "object" ? body : {}) as ErrorBody;
  const byPath: Record<string, string> = {};
  if (Array.isArray(fields))
    for (const field of fields)
      if (typeof field?.path === "string" && !(field.path in byPath))
        byPath[field.path] = String(field.msg ?? "Invalid value");
  return {
    ok: false,
    status,
    message: typeof message === "string" && message ? message : "Something went wrong",
    ...(typeof code === "string" && { code }),
    fields: byPath,
  };
};

const call = async <T>(
  url: string,
  init: RequestInit,
  convert: (body: unknown) => T
): Promise<Result<T>> => {
  try {
    // Public routes (credentials omitted) never answer 401 for a session;
    // the account's own routes get one renewal and one retry on a 401.
    const response =
      init.credentials === "omit" ? await fetch(url, init) : await fetchWithSession(url, init);
    const body = await readJson(response);
    if (response.ok) return { ok: true, value: convert(body) };
    return toFailure(response.status, body);
  } catch {
    return { ok: false, status: 0, message: CONNECTION_MESSAGE, fields: {} };
  }
};

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  ...(body !== undefined && { body: JSON.stringify(body) }),
});

export const fetchProfile = () => call<Profile>(PROFILE_ROUTE, { method: "GET" }, toProfile);

export const saveProfile = (body: Record<string, string>) =>
  call<Profile>(PROFILE_ROUTE, json("PATCH", body), toProfile);

export const fetchMyAppointments = (page = 1) =>
  call<PatientAppointmentsPage>(
    `${BOOKINGS_ROUTE}?page=${encodeURIComponent(String(page))}`,
    { method: "GET" },
    toPatientAppointmentsPage
  );

export type BookingRequest = {
  doctorId: string;
  actId: string;
  startsAt: string;
  patientNote?: string;
};

export const bookAppointment = (body: BookingRequest) =>
  call<PatientAppointment>(BOOKINGS_ROUTE, json("POST", body), toPatientAppointment);

export const cancelAppointment = (id: string) =>
  call<PatientAppointment>(
    `${BOOKINGS_ROUTE}/${encodeURIComponent(id)}/cancel`,
    json("POST"),
    toPatientAppointment
  );

/**
 * Removes the account's connection to the practice of one of its
 * appointments: the appointments the practice entered in its record are no
 * longer shown; the account's own bookings stay.
 */
export const removeConnection = (appointmentId: string) =>
  call<{ linked: boolean }>(
    `${BOOKINGS_ROUTE}/${encodeURIComponent(appointmentId)}/unlink`,
    json("POST"),
    (body) => ({ linked: (body as { linked?: unknown } | undefined)?.linked === true })
  );

/** The free start times (UTC ISO strings) of an act, for `days` local dates from `from`. */
export const fetchFreeSlots = (doctorId: string, actId: string, from: string, days: number) =>
  call<string[]>(
    `${PUBLIC_BOOKING_BASE}/${encodeURIComponent(doctorId)}/slots?${new URLSearchParams({
      actId,
      from,
      days: String(days),
    }).toString()}`,
    { method: "GET", credentials: "omit" },
    (body) => {
      const slots = (body as { slots?: unknown } | undefined)?.slots;
      return Array.isArray(slots) ? slots.filter((slot): slot is string => typeof slot === "string") : [];
    }
  );

/**
 * The public doctors among `ids` (at most 20 per call; more are asked in
 * several calls). A doctor who is no longer public is simply missing.
 */
export const fetchDoctorsById = async (ids: string[]): Promise<Map<string, PublicDoctor>> => {
  const unique = [...new Set(ids.filter(Boolean))];
  const doctors = new Map<string, PublicDoctor>();
  for (let start = 0; start < unique.length; start += DOCTORS_BY_ID_MAX) {
    const chunk = unique.slice(start, start + DOCTORS_BY_ID_MAX);
    const result = await call(
      `${PUBLIC_DOCTORS_BY_ID}?${new URLSearchParams({ ids: chunk.join(",") }).toString()}`,
      { method: "GET", credentials: "omit" },
      (body) => (Array.isArray(body) ? body.map(toPublicDoctor) : [])
    );
    if (result.ok) for (const doctor of result.value) doctors.set(doctor.doctorId, doctor);
  }
  return doctors;
};
