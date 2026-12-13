"use client";

import {
  ButtonLink,
  DarkModeProvider,
  PageMessage,
  PatientShellPage,
  useIsPhone,
  useLinkComponent,
} from "@nizar-repo/ui";

import SiteShell from ".";
import { SITE_PATHS } from "./siteLinks";

/** The message and its two ways on (inside the shell, so links go through Next's Link). */
const Message = () => {
  const Link = useLinkComponent();
  // The phone form: lg buttons (48px).
  const size = useIsPhone() ? "lg" : "md";
  return (
    <PatientShellPage width="form" className="desktop:mt-12">
      <PageMessage
        title="Page not found"
        text="This page does not exist, or its address has changed. Check the address, or go on from here."
        icon="search"
        actions={
          <>
            <ButtonLink as={Link} href={SITE_PATHS.home} variant="secondary" size={size}>
              Go to the home page
            </ButtonLink>
            <ButtonLink as={Link} href={SITE_PATHS.findDentist} size={size} icon="search">
              Find a dentist
            </ButtonLink>
          </>
        }
      />
    </PatientShellPage>
  );
};

/**
 * The page for an unknown address (proposal P53): a PageMessage in the
 * patient site's frame. A signed-out visitor on an unknown path outside the
 * public pages is sent to sign in first (proxy.ts), so this shows to a
 * signed-in visitor, and under the public paths.
 */
const PageNotFound = () => (
  <DarkModeProvider bare>
    <SiteShell>
      <Message />
    </SiteShell>
  </DarkModeProvider>
);

export default PageNotFound;
