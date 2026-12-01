import { NextResponse } from "next/server";

import { sessionToken } from "helpers/applications.server";
import { callApi, NOT_SIGNED_IN_PROFILE as NOT_SIGNED_IN } from "helpers/patientApi.server";
import { PROFILE_FIELDS, toProfile } from "helpers/profile";
import { refuseCrossSite } from "helpers/requestProtection.server";

/** The account's profile from the auth API, allow-listed. */
const readProfile = async (token: string) => {
  const answer = await callApi(token, "auth", "get", "/users/me");
  if (answer.status !== 200) return NextResponse.json(answer.body, { status: answer.status });
  return NextResponse.json(toProfile(answer.body));
};

/**
 * The signed-in account's email, username and patient profile. The token
 * stays on the server: it is read from the httpOnly session cookie.
 */
export async function GET(_: Request) {
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });
  return readProfile(token);
}

/**
 * Changes the profile fields (full name, birth date, phone number) and
 * answers the profile as stored. Only those three fields are sent on, as
 * text ("" clears one); anything else the browser sent is dropped, so this
 * route can never change the email, the username, the role or the practice.
 */
export async function PATCH(req: Request) {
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
  const body: Record<string, string> = {};
  for (const field of PROFILE_FIELDS)
    if (typeof source[field] === "string") body[field] = source[field] as string;

  const answer = await callApi(token, "auth", "patch", "/users/me", { body });
  if (answer.status !== 200) return NextResponse.json(answer.body, { status: answer.status });
  return readProfile(token);
}
