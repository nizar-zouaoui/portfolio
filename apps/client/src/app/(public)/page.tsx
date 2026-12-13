import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";

import LandingPage from "./LandingPage";

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

/** The landing page: a server component that renders the client page (it follows the session). */
export default function Page(): React.JSX.Element {
  return <LandingPage />;
}
