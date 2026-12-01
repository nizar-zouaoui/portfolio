import { NextResponse } from "next/server";

import {
  callPracticesApi,
  sessionToken,
  tokenHasDashboardAccess,
} from "helpers/applications.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

const NOT_SIGNED_IN = { message: "Sign in to see or send your application" };

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

/**
 * Only the fields an application has, as text; anything else the browser
 * sent is dropped here (the practices API ignores it too).
 */
const applicationBody = (input: unknown) => {
  const body = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const address = (
    body.address && typeof body.address === "object" ? body.address : {}
  ) as Record<string, unknown>;
  return {
    practiceName: text(body.practiceName),
    address: {
      street: text(address.street),
      postalCode: text(address.postalCode),
      city: text(address.city),
      country: text(address.country),
    },
    phoneNumber: text(body.phoneNumber),
    licenceNumber: text(body.licenceNumber),
  };
};

/**
 * The signed-in account's applications (newest first) and whether its
 * session opens the dashboard. The token stays on the server: it is read
 * from the httpOnly session cookie and sent to the practices API from here.
 */
export async function GET(_: Request) {
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });

  const answer = await callPracticesApi(token, "get", "/applications/mine");
  if (answer.status !== 200)
    return NextResponse.json(answer.body, { status: answer.status });
  return NextResponse.json({
    applications: Array.isArray(answer.body) ? answer.body : [],
    hasDashboardAccess: tokenHasDashboardAccess(token),
  });
}

/** Sends an application for the signed-in account; the API's answer is passed on. */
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

  const answer = await callPracticesApi(token, "post", "/applications", applicationBody(input));
  return NextResponse.json(answer.body, { status: answer.status });
}
