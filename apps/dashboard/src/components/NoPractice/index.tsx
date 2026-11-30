import SEOHelmet from "components/SEO";

/**
 * Shown instead of the patients, acts and appointments pages to an account
 * that has clinic access but is in no practice: the clinical APIs answer
 * 403 "No practice" to its token, so there is nothing to load.
 */
const NoPractice = () => (
  <div className="max-w-xl mx-auto px-6 py-16 text-center">
    <SEOHelmet description="Your account is not in a practice" title="No practice - Dashboard" />
    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
      No practice
    </h1>
    <p className="text-gray-600 dark:text-gray-400">
      Your account is not in a practice yet, so there are no patients, acts or
      appointments to show. An administrator places accounts in a practice;
      once that is done, sign in again or reload this page.
    </p>
  </div>
);

export default NoPractice;
