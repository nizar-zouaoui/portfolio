import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui/src/brand";
import ThemeScript from "Components/ThemeScript";

import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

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
  return (
    // suppressHydrationWarning: the theme script changes the class of <html>
    // before React hydrates, so the server markup and the client differ there.
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className}`}>
        {/* First in the body, so the theme is set before anything is painted */}
        <ThemeScript />
        {children}
      </body>
    </html>
  );
}
