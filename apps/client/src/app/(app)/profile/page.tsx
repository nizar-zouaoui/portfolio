import { Suspense } from "react";

import { APP_NAME } from "@nizar-repo/ui/src/brand";
import Loader from "@nizar-repo/ui/src/components/Loader";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import Profile from "Components/Profile";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Your profile - ${APP_NAME}`,
  description: `Your account and the details the practice needs when you book on ${APP_NAME}.`,
};

/** /profile (flow f05). Signed-in accounts only: the proxy sends anyone else to the login page. */
const ProfilePage = () => (
  <PatientShellPage width="form">
    {/* Profile reads the return path from the address (useSearchParams). */}
    <Suspense fallback={<Loader label="Loading your profile..." />}>
      <Profile />
    </Suspense>
  </PatientShellPage>
);

export default ProfilePage;
