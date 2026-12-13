import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui/src/brand";
import ThemeScript from "Components/ThemeScript";

import type { Metadata, Viewport } from "next";

import "./globals.css";

// Each page sets its whole title, "{Page} - Dentini" (pages.md); a page
// without one is "Dentini". No title template here: the pages already write
// the suffix, and a template would repeat it.
export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

// The bars' ground (the --surface token of the light theme). The theme
// script sets the dark theme's value when the dark theme is on; the meta tag
// needs a literal colour.
export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  // The font (Nunito Sans) comes from the shared stylesheet, as in the
  // dashboard: the font files of the repo, served by the app, no network font.
  return (
    // suppressHydrationWarning: the theme script sets data-theme (and, for
    // the old pages, the dark class) on <html> before React hydrates, so the
    // server markup and the client differ there.
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* First in the body, so the theme is set before anything is painted */}
        <ThemeScript />
        {children}
      </body>
    </html>
  );
}
