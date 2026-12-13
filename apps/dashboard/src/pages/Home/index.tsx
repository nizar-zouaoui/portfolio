import { Link } from "react-router";

import { APP_DESCRIPTION, ButtonLink, Card, PageHeader, useIsPhone } from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";
import useAuth from "contexts/AuthContext/useAuth";

import { patientSiteHref } from "components/Layout/useLayout";
import SEOHelmet from "components/SEO";

import { READ_APPOINTMENTS } from "helpers/clinicAccess";

import TodayHome from "./TodayHome";

export const HOME_LINE =
  "Dental clinic management: patients, treatments, appointments and payments in one place.";
const HOME_TEXT =
  "This workspace is for clinic staff to manage patients, the catalog of acts and each patient's appointments.";

/**
 * The dashboard's Home (flow f07-03). Signed out: what the workspace is,
 * with the ways to the patient site and to sign in. Signed in with the right
 * to read appointments: today's work (proposals f07-03d and f07-03e). Signed
 * in without it: the ways to Patients and Acts.
 */
const Home = () => {
  const phone = useIsPhone();
  const { isAuthenticated, userData } = useAuth();
  const { can, practiceId } = useAccess();
  const size = phone ? "lg" : "md";

  if (isAuthenticated && practiceId && can(READ_APPOINTMENTS))
    return (
      <>
        <SEOHelmet title="Home" description={APP_DESCRIPTION} />
        <TodayHome name={userData?.username} />
      </>
    );

  const actions = isAuthenticated ? (
    <>
      <ButtonLink as={Link} to="/patients" variant="secondary" icon="users" size={size} full={phone}>
        Patients
      </ButtonLink>
      <ButtonLink as={Link} to="/acts" variant="secondary" icon="clipboard-list" size={size} full={phone}>
        Acts
      </ButtonLink>
    </>
  ) : (
    (() => {
      const signIn = (
        <ButtonLink key="in" as={Link} to="/login" size={size} full={phone}>
          Sign in to continue
        </ButtonLink>
      );
      const site = (
        <ButtonLink key="site" href={patientSiteHref()} variant="secondary" size={size} full={phone}>
          Go to the patient site
        </ButtonLink>
      );
      // The main action comes first on a phone, last on a desktop.
      return phone ? [signIn, site] : [site, signIn];
    })()
  );

  return (
    <>
      <SEOHelmet title="Home" description={APP_DESCRIPTION} />
      <PageHeader icon="home" title="Home" count={HOME_LINE} />
      <div className="w-full max-w-content-reading">
        <Card as="section" aria-label="About this workspace" className="flex flex-col gap-5">
          <p className="text-body m-0">{HOME_TEXT}</p>
          <div className={phone ? "flex flex-col gap-2.5" : "flex flex-wrap gap-3"}>{actions}</div>
        </Card>
      </div>
    </>
  );
};

export default Home;
