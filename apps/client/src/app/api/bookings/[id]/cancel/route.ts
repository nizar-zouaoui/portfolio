import { NextResponse } from "next/server";

import { sessionToken } from "helpers/applications.server";
import { isObjectId, toPatientAppointment } from "helpers/booking";
import { callApi, NOT_SIGNED_IN_BOOKINGS as NOT_SIGNED_IN } from "helpers/patientApi.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

type Context = { params: Promise<{ id: string }> };

/**
 * Cancels one of the signed-in account's bookings. The API decides whether
 * it may (its own, still booked, before the practice's deadline); its answer
 * is passed on. The token is read from the httpOnly session cookie.
 */
export async function POST(req: Request, { params }: Context) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });

  const { id } = await params;
  if (!isObjectId(id))
    return NextResponse.json({ message: "Appointment not found" }, { status: 404 });

  const answer = await callApi(token, "medical-histories", "post", `/bookings/${id}/cancel`);
  if (answer.status !== 200) return NextResponse.json(answer.body, { status: answer.status });
  return NextResponse.json(toPatientAppointment(answer.body));
}
