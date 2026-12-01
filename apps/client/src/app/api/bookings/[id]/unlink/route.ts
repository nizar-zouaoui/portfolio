import { NextResponse } from "next/server";

import { sessionToken } from "helpers/applications.server";
import { isObjectId } from "helpers/booking";
import { callApi, NOT_SIGNED_IN_BOOKINGS as NOT_SIGNED_IN } from "helpers/patientApi.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

type Context = { params: Promise<{ id: string }> };

/**
 * Removes the signed-in account's connection to the practice of one of its
 * appointments (the link the practice made to its patient record). The API
 * decides whether the account may (an appointment it can see); its answer is
 * passed on, reduced to `{ linked }` (whether a link still exists after the
 * call). The token is read from the httpOnly session cookie.
 */
export async function POST(req: Request, { params }: Context) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });

  const { id } = await params;
  if (!isObjectId(id))
    return NextResponse.json({ message: "Appointment not found" }, { status: 404 });

  const answer = await callApi(token, "medical-histories", "post", `/bookings/${id}/unlink`);
  if (answer.status !== 200) return NextResponse.json(answer.body, { status: answer.status });
  const linked = (answer.body as { linked?: unknown } | undefined)?.linked === true;
  return NextResponse.json({ linked });
}
