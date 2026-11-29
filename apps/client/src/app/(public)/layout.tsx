"use client";

import { DarkModeProvider } from "@nizar-repo/ui";
import Navbar from "Components/NavBar";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <>
      <DarkModeProvider>
        <Navbar />
        {children}
      </DarkModeProvider>
    </>
  );
}
