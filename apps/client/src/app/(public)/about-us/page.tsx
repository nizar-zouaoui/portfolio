import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";

import AboutPage from "./AboutPage";

export const metadata: Metadata = {
  title: `About - ${APP_NAME}`,
  description: APP_DESCRIPTION,
};

/** About us: a server component that renders the client page. */
export default function AboutUsPage(): React.JSX.Element {
  return <AboutPage />;
}
