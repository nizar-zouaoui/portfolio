import { NextResponse } from "next/server";

import { sessionToken } from "helpers/applications.server";
import {
  isIsoInstant,
  isObjectId,
  PATIENT_NOTE_MAX,
  PROFILE_INCOMPLETE,
  toPatientAppointment,
  toPatientAppointmentsPage,
} from "helpers/booking";
import {
  callApi,
  MY_APPOINTMENTS_PAGE_SIZE,
  NOT_SIGNED_IN_BOOKINGS as NOT_SIGNED_IN,
} from "helpers/patientApi.server";
import { isProfileComplete, toProfile } from "helpers/profile";
import { refuseCrossSite } from "helpers/requestProtection.server";

/**
 * The signed-in account's appointments (?page=), allow-listed. The token is
 * read from the httpOnly session cookie and sent to the API from here.
 */
export async function GET(req: Request) {
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });

  const raw = new URL(req.url).searchParams.get("page") ?? "1";
  const page = /^\d{1,5}$/.test(raw) && Number(raw) >= 1 ? Number(raw) : 1;
  const answer = await callApi(token, "medical-histories", "get", "/bookings/mine", {
    params: { page, limit: MY_APPOINTMENTS_PAGE_SIZE },
  });
  if (answer.status !== 200) return NextResponse.json(answer.body, { status: answer.status });
  return NextResponse.json(toPatientAppointmentsPage(answer.body));
}

/**
 * Books the chosen time for the signed-in account. The browser sends the
 * choice only (doctor, reason, time, optional note); the patient details are
 * the account's own profile, read here from the auth API with the session's
 * token. An incomplete profile is a 409 with code PROFILE_INCOMPLETE. The
 * API's answer (201, 404, 409, 422) is passed on.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ message: "Request body must be JSON" }, { status: 400 });
  }
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const { doctorId, actId, startsAt, patientNote } = source;
  if (!isObjectId(doctorId) || !isObjectId(actId) || !isIsoInstant(startsAt))
    return NextResponse.json({ message: "Choose a reason and a time first" }, { status: 400 });
  const note =
    typeof patientNote === "string" ? patientNote.trim().slice(0, PATIENT_NOTE_MAX) : "";

  const me = await callApi(token, "auth", "get", "/users/me");
  if (me.status !== 200) return NextResponse.json(me.body, { status: me.status });
  const profile = toProfile(me.body);
  if (!isProfileComplete(profile)) return NextResponse.json(PROFILE_INCOMPLETE, { status: 409 });

  const answer = await callApi(token, "medical-histories", "post", "/bookings", {
    body: {
      doctorId,
      actId,
      startsAt,
      patient: {
        fullName: profile.fullName,
        birthDate: profile.birthDate,
        phoneNumber: profile.phoneNumber,
      },
      ...(note && { patientNote: note }),
    },
  });
  if (answer.status !== 201) return NextResponse.json(answer.body, { status: answer.status });
  return NextResponse.json(toPatientAppointment(answer.body), { status: 201 });
}
