"use client";
import { useEffect, useRef } from "react";

import { Notice } from "@nizar-repo/ui";
import { useAuth } from "Contexts/AuthContext";

import { usePathname } from "next/navigation";

import { CONFIRM_EMAIL_PAGE } from "./paths";
import ResendLink from "./ResendLink";

/** At most one renewal per this long when the tab comes back into view. */
const RECHECK_INTERVAL_MS = 30_000;

/**
 * The notice every signed-in page shows while the account's address is not
 * confirmed: it cannot be dismissed, says what is waiting on it, and offers
 * a new link. When the tab comes back into view (the link may have been
 * opened in another tab or browser), the session is renewed once so the
 * notice goes away by itself.
 */
const ConfirmEmailNotice = () => {
  const { claims, userData, refreshSession } = useAuth();
  const pathname = usePathname();
  const unconfirmed = Boolean(claims && claims.emailConfirmed === false);
  const lastCheck = useRef(0);

  useEffect(() => {
    if (!unconfirmed) return;
    const recheck = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastCheck.current < RECHECK_INTERVAL_MS) return;
      lastCheck.current = now;
      void refreshSession();
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
    };
  }, [unconfirmed, refreshSession]);

  // The confirmation page says all of this itself.
  if (!unconfirmed || pathname === CONFIRM_EMAIL_PAGE) return null;

  const email = userData?.email ?? claims?.email;
  return (
    <Notice
      as="section"
      variant="bar"
      tone="warning"
      aria-label="Confirm your email address"
      title="Please confirm your email address."
      actions={<ResendLink />}
    >
      We sent a link to <span className="font-medium">{email}</span>. Until you open it, you cannot
      book online, have your account linked to your patient record, or apply as a dentist.
    </Notice>
  );
};

export default ConfirmEmailNotice;
