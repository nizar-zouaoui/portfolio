import { useState } from "react";

import { Button } from "@nizar-repo/ui";
import useAuth from "contexts/AuthContext/useAuth";
import { renewSessionOnce } from "sdks/sessionRenewal";

import { resendConfirmationLink, ResendResult } from "helpers/emailConfirmation";

/**
 * Shown on every dashboard page to a signed-in account whose email address
 * is not confirmed (email step 4): such an account gets none of the booking
 * emails (a new booking, a patient's cancellation), so the doctor is told
 * here. "Send the link again" asks the Next client's /api/email/resend;
 * "I have confirmed it" renews the session, whose claims then say so and the
 * notice goes away. It cannot be dismissed.
 */
const ConfirmEmailNotice = () => {
  const { claims, userData } = useAuth();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ResendResult | null>(null);

  if (!claims || claims.emailConfirmed !== false) return null;

  const resend = async () => {
    setBusy(true);
    setResult(null);
    setResult(await resendConfirmationLink());
    setBusy(false);
  };

  const recheck = async () => {
    setBusy(true);
    setResult(null);
    // A renewed session brings the claims as they are now (AuthProvider).
    const renewed = await renewSessionOnce();
    setBusy(false);
    if (!renewed)
      setResult({ ok: false, message: "The session could not be renewed. Please reload the page." });
    else setResult({ ok: true, message: "Not confirmed yet: open the link in the email first." });
  };

  const email = userData?.email ?? claims.email;
  return (
    <section
      aria-label="Confirm your email address"
      className="border-b border-warning-300 bg-warning-50 dark:border-warning-700 dark:bg-warning-900/30"
    >
      <div className="px-6 py-3 space-y-2">
        <p className="text-sm text-gray-900 dark:text-white">
          <strong>Please confirm your email address.</strong> We sent a link to{" "}
          <span className="font-medium">{email}</span>. Until you open it, you get no email
          about your online bookings: no notice of a new booking, nor of a patient&apos;s
          cancellation.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void resend()}>
            {busy ? "Please wait..." : "Send the link again"}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void recheck()}>
            I have confirmed it
          </Button>
          <p
            role="status"
            className={`text-sm ${
              result?.ok === false ? "text-error-700 dark:text-error-300" : "text-gray-700 dark:text-gray-300"
            }`}
          >
            {result?.message ?? ""}
          </p>
        </div>
      </div>
    </section>
  );
};

export default ConfirmEmailNotice;
