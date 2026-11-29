import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  createSession,
  deleteSession,
  updateSession,
} from "helpers/session-management";

// Three non-empty base64url segments: header.payload.signature
const JWT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

const badRequest = (error: string) =>
  NextResponse.json({ error }, { status: 400 });

/** Creates the session cookies from a JWT the browser got at login. */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Request body must be JSON");
  }

  const token =
    body && typeof body === "object" ? (body as { token?: unknown }).token : "";
  if (typeof token !== "string" || token === "") {
    return badRequest("Token not provided");
  }
  if (!JWT_SHAPE.test(token)) {
    return badRequest("Token is not a valid JWT");
  }

  try {
    await createSession(token);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}

/**
 * Tells whether a session exists. It never returns the token: the httpOnly
 * cookie is there so that scripts cannot read it.
 */
export async function GET(_: Request) {
  const token = (await cookies()).get("AUTH_SESSION")?.value;
  return NextResponse.json({ authenticated: Boolean(token) });
}

export async function PUT(_: Request) {
  const token = (await cookies()).get("AUTH_SESSION")?.value;
  if (!token) {
    return NextResponse.json({ success: false, userData: null });
  }
  const sessionUpdate = await updateSession();
  return NextResponse.json(sessionUpdate);
}

export async function DELETE(_req: Request) {
  await deleteSession();
  return NextResponse.json({ success: true });
}
