import { APP_NAME, Card, PageHeader } from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

const DESCRIPTION =
  "What this application manages: patients, acts and appointments.";

/** About us (no board of its own): the page header and one card of text, at the reading width. */
const AboutUs = () => (
  <div className="max-w-content-reading">
    <SEOHelmet title="About us" description={DESCRIPTION} />
    <PageHeader icon="info" title="About us" count={DESCRIPTION} />
    <Card as="section" aria-label="About this workspace" className="flex flex-col gap-3">
      <p className="text-body m-0">
        {APP_NAME} helps clinic staff keep patient records, maintain a catalog
        of acts (treatments with a price) and follow each patient&apos;s
        appointments.
      </p>
      <p className="text-body m-0">
        An appointment records its date, the acts performed with their tooth
        numbers, the confirmed price, the payment status (paid, pending or free)
        and notes.
      </p>
    </Card>
  </div>
);

export default AboutUs;
