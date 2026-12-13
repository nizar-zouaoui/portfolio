import { APP_NAME } from "@nizar-repo/ui/src/brand";
import PageNotFound from "Components/NavBar/PageNotFound";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: `Page not found - ${APP_NAME}`,
};

/**
 * Any address the site does not have (proposal P53). A server component:
 * it renders the client frame and passes it nothing but the page.
 */
export default function NotFound(): React.JSX.Element {
  return <PageNotFound />;
}
