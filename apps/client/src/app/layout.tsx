import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui/src/brand";
import ThemeScript from "Components/ThemeScript";

import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  // The text face (Inter) comes from the shared stylesheet, as in the
  // dashboard: the same font file, no network font.
  return (
    // suppressHydrationWarning: the theme script changes the class of <html>
    // before React hydrates, so the server markup and the client differ there.
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* First in the body, so the theme is set before anything is painted */}
        <ThemeScript />
        {children}
      </body>
    </html>
  );
}
