import type { Gallery } from "./types";
import ThemeSwitch, { ThemeRow } from "../components/ThemeSwitch";

export const gallery: Gallery = {
  root: ["dn-theme-switch", "dn-theme-row"],
  items: [
    <ThemeSwitch value="light" />,
    <ThemeSwitch value="dark" />,
    <ThemeSwitch value="system" />,
    <ThemeSwitch value="light" optionClassNames={{ dark: "is-hover" }} />,
    <ThemeSwitch value="light" optionClassNames={{ system: "is-focus" }} />,
    <ThemeSwitch value="light" optionClassNames={{ dark: "is-pressed" }} />,
    <ThemeSwitch value="light" size="sm" />,
    <ThemeSwitch value="dark" />,
    <ThemeSwitch value="system" size="lg" />,
    <ThemeRow value="light" />,
    <ThemeRow value="dark" size="lg" />,
    // Dark theme.
    <ThemeSwitch value="dark" />,
    <ThemeSwitch value="system" optionClassNames={{ dark: "is-hover" }} />,
    <ThemeSwitch value="light" optionClassNames={{ system: "is-focus" }} />,
    <ThemeSwitch value="dark" size="sm" />,
    <ThemeRow value="dark" />,
  ],
};
