"use client";

import React from "react";

import { DarkModeContext, useDarkModeContext } from "./useDarkMode";

const DarkModeProvider: React.FC<
  React.PropsWithChildren<{
    className?: string;
    /**
     * Only the theme state, no wrapper element: for an app whose shell
     * (PatientShell, DashboardShell) has its own `<main>`.
     */
    bare?: boolean;
  }>
> = ({ className, bare = false, children }) => {
  const { value } = useDarkModeContext();

  return (
    <DarkModeContext.Provider value={value}>
      {bare ? children : <DarkModeWrapper className={className}>{children}</DarkModeWrapper>}
    </DarkModeContext.Provider>
  );
};

export default DarkModeProvider;

const DarkModeWrapper: React.FC<
  React.PropsWithChildren<{ className?: string }>
> = ({
  className = "min-h-screen transition-[background-color]",
  children,
}) => <main className={className}>{children}</main>;
