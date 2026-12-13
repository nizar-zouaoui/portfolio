"use client";

import React, { useId } from "react";

import SegmentedControl from "../SegmentedControl";
import { type ITheme, useDarkMode } from "../../DarkModeProvider/useDarkMode";
import { cx } from "../../utils/classNames";

export type ThemeChoice = ITheme;

/** The three words, also the buttons' names and tooltips. */
export type ThemeLabels = { light: string; dark: string; system: string };

const DEFAULT_LABELS: ThemeLabels = { light: "Light", dark: "Dark", system: "System" };

export type ThemeSwitchProps = {
  /**
   * The chosen theme. Without it the switch reads and sets the theme of the
   * DarkModeProvider (which stores it and puts `data-theme` on <html>).
   */
  value?: ThemeChoice;
  onChange?: (theme: ThemeChoice) => void;
  /** sm 28 in 36 (top bars, menus), md 32 in 40, lg 44 in 52 (phone menus). */
  size?: "sm" | "md" | "lg";
  /** The group's name: "Colour theme". */
  label?: string;
  /** The id of a visible word naming the group (the "Theme" row), in place of `label`. */
  labelledBy?: string;
  labels?: Partial<ThemeLabels>;
  /** Static states for previews, per option (`{ dark: "is-hover" }`). */
  optionClassNames?: Partial<Record<ThemeChoice, string>>;
  className?: string;
};

/**
 * The visible three-way theme control (`dn-segmented dn-theme-switch`):
 * Light (sun), Dark (moon), System (monitor), icons only, each named and
 * pressed when chosen. It sets the theme directly.
 */
const ThemeSwitch = ({
  value,
  onChange,
  size = "md",
  label = "Colour theme",
  labelledBy,
  labels,
  optionClassNames = {},
  className,
}: ThemeSwitchProps) => {
  const { theme, setTheme } = useDarkMode();
  const words = { ...DEFAULT_LABELS, ...labels };
  const current = value ?? theme;
  const choose = (next: ThemeChoice) => {
    if (onChange) onChange(next);
    if (value === undefined) setTheme(next);
  };
  return (
    <SegmentedControl<ThemeChoice>
      label={label}
      labelledBy={labelledBy}
      size={size}
      value={current}
      onChange={choose}
      className={cx("dn-theme-switch", className)}
      options={[
        { value: "light", label: words.light, icon: "sun", className: optionClassNames.light },
        { value: "dark", label: words.dark, icon: "moon", className: optionClassNames.dark },
        { value: "system", label: words.system, icon: "monitor", className: optionClassNames.system },
      ]}
    />
  );
};

export type ThemeRowProps = Omit<ThemeSwitchProps, "labelledBy"> & {
  /** The row's word: "Theme". */
  rowLabel?: React.ReactNode;
  /**
   * How the group is named: by the row's word (`aria-labelledby`, the
   * default) or by its own `label` ("Colour theme", as in the menus and the
   * phone sheet).
   */
  nameBy?: "row" | "label";
  rowClassName?: string;
};

/**
 * The labelled form for a menu or the phone sheet (`dn-theme-row`): the
 * word "Theme" on the left, the switch on the right.
 */
export const ThemeRow = ({ rowLabel = "Theme", nameBy = "row", rowClassName, ...rest }: ThemeRowProps) => {
  const id = useId();
  const labelId = nameBy === "row" ? `${id}-theme` : undefined;
  return (
    <div className={cx("dn-theme-row", rowClassName)}>
      <span className="dn-theme-row__label" id={labelId}>
        {rowLabel}
      </span>
      <ThemeSwitch {...rest} labelledBy={labelId} />
    </div>
  );
};

export default ThemeSwitch;
