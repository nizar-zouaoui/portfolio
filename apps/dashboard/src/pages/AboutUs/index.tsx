import { APP_NAME, PageHeader } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import SEOHelmet from "components/SEO";

const DESCRIPTION =
  "What this application manages: patients, acts and appointments.";

const AboutUs = () => (
  <div className="content-reading">
    <SEOHelmet title="About Us" description={DESCRIPTION} />
    <PageHeader
      icon={<Icons.InformationCircle />}
      title="About Us"
      description={DESCRIPTION}
    />
    <div className="unified-card space-y-3 p-6">
      <p>
        {APP_NAME} helps clinic staff keep patient records, maintain a catalog
        of acts (treatments with a price) and follow each patient&apos;s
        appointments.
      </p>
      <p>
        An appointment records its date, the acts performed with their tooth
        numbers, the confirmed price, the payment status (paid, pending or
        free) and notes.
      </p>
    </div>
  </div>
);

export default AboutUs;
