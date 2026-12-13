import React from "react";
import { Link } from "react-router";

import { ButtonLink } from "@nizar-repo/ui";

/**
 * A page under Patients on a phone starts with a quiet "back" link above
 * its page header (the phone top bar has no breadcrumb): "< Patients", or
 * "< Leila Trabelsi" on the appointment forms. Hidden from 600px, where the
 * breadcrumb leads back.
 */
export const PhoneBackLink = ({ label, href }: { label: string; href: string }) => (
  <div className="-mb-2 desktop:hidden">
    <ButtonLink as={Link} to={href} variant="quiet" size="lg" icon="chevron-left">
      {label}
    </ButtonLink>
  </div>
);

/** The page's parts, as children of the shell's `<main>`, after the phone back link. */
const FormPage = ({
  backLabel,
  backHref,
  children,
}: {
  backLabel: string;
  backHref: string;
  children: React.ReactNode;
}) => (
  <>
    <PhoneBackLink label={backLabel} href={backHref} />
    {children}
  </>
);

export default FormPage;
