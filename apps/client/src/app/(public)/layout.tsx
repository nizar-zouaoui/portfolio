"use client";

import { DarkModeProvider } from "@nizar-repo/ui";
import SiteShell from "Components/NavBar";

/**
 * The public pages (landing, About us, the dentists): the patient site's
 * frame, without the session machinery (the bar reads the status cookie and
 * asks the server once for the account's name and role) and without the
 * warning bar.
 */
export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <DarkModeProvider bare>
      <SiteShell>{children}</SiteShell>
    </DarkModeProvider>
  );
}
