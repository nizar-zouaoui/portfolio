"use client";

import {
  Button,
  ButtonLink,
  PageMessage,
  PatientShellPage,
  useIsPhone,
  useLinkComponent,
} from "@nizar-repo/ui";

/**
 * Board f03-03f: an unknown slug, a doctor who is not listed and one whose
 * practice is suspended all look the same.
 */
export const DoctorNotFoundMessage = () => {
  const Link = useLinkComponent();
  const phone = useIsPhone();
  return (
    <PatientShellPage width="form" className="desktop:mt-12">
      <PageMessage
        title="Doctor not found"
        text="This page does not exist, or the dentist is not listed in the doctor search at the moment."
        icon="search"
        actions={
          <ButtonLink as={Link} href="/doctors" icon="search" size={phone ? "lg" : "md"} full={phone}>
            Search for a dentist
          </ButtonLink>
        }
      />
    </PatientShellPage>
  );
};

/**
 * Board f03-03g (proposal P1): the dentist's page could not be loaded (the
 * practices API failed), with a way back to the search and "Try again".
 */
export const DoctorPageFailedMessage = ({ onRetry }: { onRetry: () => void }) => {
  const Link = useLinkComponent();
  const size = useIsPhone() ? "lg" : "md";
  return (
    <PatientShellPage width="form" className="desktop:mt-12">
      <PageMessage
        tone="error"
        title="This page could not be loaded"
        text="The dentist's page is not available right now. Please try again in a moment."
        actions={
          <>
            <ButtonLink as={Link} href="/doctors" variant="secondary" size={size}>
              Back to the doctor search
            </ButtonLink>
            <Button type="button" size={size} onClick={onRetry}>
              Try again
            </Button>
          </>
        }
      />
    </PatientShellPage>
  );
};
