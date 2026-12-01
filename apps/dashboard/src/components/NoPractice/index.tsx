import SEOHelmet from "components/SEO";

/**
 * Shown instead of the patients, acts and appointments pages to an account
 * that has clinic access but is in no practice: the clinical APIs answer
 * 403 "No practice" to its token, so there is nothing to load.
 */
const NoPractice = () => (
  <div className="content-reading py-10 text-center">
    <SEOHelmet description="Your account is not in a practice" title="No practice - Dashboard" />
    <h1 className="page-title mb-2">
      No practice
    </h1>
    <p className="page-description">
      Your account is not in a practice yet, so there are no patients, acts or
      appointments to show. An administrator places accounts in a practice;
      once that is done, sign in again or reload this page.
    </p>
  </div>
);

export default NoPractice;
