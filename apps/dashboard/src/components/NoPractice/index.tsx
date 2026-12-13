import PageMessage from "components/PageMessage";
import SEOHelmet from "components/SEO";

/**
 * Shown instead of the patients, acts and appointments pages to an account
 * that has clinic access but is in no practice: the clinical APIs answer
 * 403 "No practice" to its token, so there is nothing to load. The frame
 * stays (the sidebar, without its practice block).
 */
const NoPractice = () => (
  <>
    <SEOHelmet description="Your account is not in a practice" title="No practice" />
    <div className="flex justify-center desktop:pt-12">
      <PageMessage
        className="w-full max-w-content-reading"
        icon="office-building"
        title="No practice"
        text="Your account is not in a practice yet, so there are no patients, acts or appointments to show. An administrator places accounts in a practice; once that is done, sign in again or reload this page."
        plain
      />
    </div>
  </>
);

export default NoPractice;
