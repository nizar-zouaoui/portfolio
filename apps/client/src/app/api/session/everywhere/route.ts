import { NextResponse } from "next/server";

import { refuseCrossSite } from "helpers/requestProtection.server";
import { signOutEverywhere } from "helpers/session-management";

/**
 * "Sign out everywhere": ends every session of the signed-in account at the
 * auth API and clears this browser's cookies. 200 when done, 401 without a
 * session (nothing to end), 502 when the auth API did not do it (the
 * cookies are kept, so the visitor can try again).
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const result = await signOutEverywhere();
  if (result === "done") return NextResponse.json({ success: true });
  if (result === "signed-out")
    return NextResponse.json({ message: "You are not signed in" }, { status: 401 });
  return NextResponse.json(
    { message: "Signing out everywhere did not work. Please try again." },
    { status: 502 }
  );
}
