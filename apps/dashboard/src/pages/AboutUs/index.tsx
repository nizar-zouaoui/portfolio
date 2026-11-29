import { APP_NAME } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

const DESCRIPTION =
  "What this application manages: patients, acts and appointments.";

const AboutUs = () => {
  usePageHeaderInit({
    title: "About Us",
    description: DESCRIPTION,
    icon: <Icons.InformationCircle />,
  });
  return (
    <>
      <SEOHelmet title="About Us" description={DESCRIPTION} />
      <div className="text-center">
        <h1>About {APP_NAME}</h1>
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
    </>
  );
};

export default AboutUs;
