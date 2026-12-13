import React from "react";

import { AppLink } from "@nizar-repo/ui";

import { patientSiteHref } from "components/Layout/useLayout";
import Login from "components/Login";
import SEOHelmet from "components/SEO";

/**
 * The dashboard's own sign-in (boards f07-02, f07-02a): the sign-in card in
 * the form width, and a way back to the patient site under it.
 */
const LoginPage: React.FC = () => {
  return (
    <>
      <SEOHelmet title="Sign in" description="Sign in to the Dentini dashboard." />
      <h1 className="dn-sr-only">Sign in to the dashboard</h1>
      <div className="flex flex-col items-center gap-5 desktop:pt-4">
        <div className="w-full max-w-content-form">
          <Login />
        </div>
        <p className="text-small m-0 text-center text-text-muted">
          Looking for a dentist? <AppLink href={patientSiteHref()} className="dn-link">Go to the patient site</AppLink>
        </p>
      </div>
    </>
  );
};

export default LoginPage;
