"use client";

import DarkModeIcon from "./DarkModeIcon";
import LighModeIcon from "./LightModeIcon";
import SystemModeIcon from "./SystemModeIcon";
import { useDarkMode } from "../../DarkModeProvider/useDarkMode";

/** @deprecated The old cycling theme button. Use ThemeSwitch (or ThemeRow in a menu). Exported as LegacyDarkMode. */
const DarkMode = () => {
  const { theme, toggleDarkMode } = useDarkMode();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleDarkMode}
        aria-label="Toggle color theme"
        title={`Theme: ${theme}`}
        className="nav-control mr-3 flex h-10 w-10 cursor-pointer p-0 text-sm md:mr-0"
      >
        {(() => {
          switch (theme) {
            case "light":
              return (
                <LighModeIcon className="m-auto h-5 w-5 fill-gray-700 stroke-gray-700 dark:fill-slate-100 dark:stroke-slate-100" />
              );
            case "system":
              return (
                <SystemModeIcon className="m-auto h-5 w-5 fill-gray-700 stroke-gray-700 dark:fill-slate-100 dark:stroke-slate-100" />
              );
            default:
              return (
                <DarkModeIcon className="m-auto h-5 w-5 fill-gray-700 stroke-gray-700 dark:fill-slate-100 dark:stroke-slate-100" />
              );
          }
        })()}
      </button>
    </div>
  );
};

export default DarkMode;
