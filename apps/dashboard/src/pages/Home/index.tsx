import { Link } from "react-router";

import { APP_DESCRIPTION, APP_NAME, PageHeader } from "@nizar-repo/ui";
import useAuth from "contexts/AuthContext/useAuth";

import { SectionIcon } from "components/Layout/sectionIcons";
import SEOHelmet from "components/SEO";

const Home = () => {
  const { hasClinicAccess } = useAuth();
  return (
    <div className="content-reading">
      <SEOHelmet title={APP_NAME} description={APP_DESCRIPTION} />
      <PageHeader
        icon={<SectionIcon.home />}
        title="Home"
        description={APP_DESCRIPTION}
      />
      <div className="unified-card space-y-3 p-6">
        <p>
          This workspace is for clinic staff to manage patients, the catalog of
          acts and each patient&apos;s appointments.
        </p>
        <p>
          {hasClinicAccess ? (
            <>
              <Link className="text-link" to="/patients">
                Patients
              </Link>{" "}
              |{" "}
              <Link className="text-link" to="/acts">
                Acts
              </Link>
            </>
          ) : (
            <Link className="text-link" to="/login">
              Sign in to continue
            </Link>
          )}
        </p>
      </div>
    </div>
  );
};

export default Home;
