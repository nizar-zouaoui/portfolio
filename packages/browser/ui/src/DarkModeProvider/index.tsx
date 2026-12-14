"use client";

import React from "react";

import { DarkModeContext, useDarkModeContext } from "./useDarkMode";

/**
 * Holds the theme choice (light, dark or system) for the theme switches. It
 * renders no element of its own: the page's theme script puts `data-theme`
 * on <html> and stores the choice in `localStorage.theme`.
 */
const DarkModeProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { value } = useDarkModeContext();

  return <DarkModeContext.Provider value={value}>{children}</DarkModeContext.Provider>;
};

export default DarkModeProvider;
