import { Link } from "react-router";

import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAuth from "contexts/AuthContext/useAuth";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

const Home = () => {
  const { hasClinicAccess } = useAuth();
  usePageHeaderInit({
    title: "Home",
    description: APP_DESCRIPTION,
    icon: <Icons.Home />,
  });
  return (
    <>
      <SEOHelmet title={APP_NAME} description={APP_DESCRIPTION} />
      <div className="text-center">
        <h1>Welcome to {APP_NAME}</h1>
        <p>
          This workspace is for clinic staff to manage patients, the catalog of
          acts and each patient&apos;s appointments.
        </p>
        <p>
          {hasClinicAccess ? (
            <>
              <Link to="/patients">Patients</Link> |{" "}
              <Link to="/acts">Acts</Link>
            </>
          ) : (
            <Link to="/login">Sign in to continue</Link>
          )}
        </p>
      </div>
    </>
  );
};

export default Home;
