"use client";

import { DarkModeProvider } from "@nizar-repo/ui";
import Navbar from "Components/NavBar";
import ThemeScript from "Components/ThemeScript";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <>
      <ThemeScript />
      <DarkModeProvider>
        <Navbar />
        {children}
      </DarkModeProvider>
    </>
  );
}
