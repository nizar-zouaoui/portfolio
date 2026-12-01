import { Suspense } from "react";

import { APP_NAME } from "@nizar-repo/ui/src/brand";
import Profile from "Components/Profile";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Your profile - ${APP_NAME}`,
  description: `Your account and the details the practice needs when you book on ${APP_NAME}.`,
};

/** Signed-in accounts only: the proxy sends anyone else to the login page. */
const ProfilePage = () => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="content-form space-y-8">
      <h1 className="page-title">Your profile</h1>
      {/* Profile reads the return path from the address (useSearchParams). */}
      <Suspense fallback={<p>Loading your profile...</p>}>
        <Profile />
      </Suspense>
    </div>
  </main>
);

export default ProfilePage;
