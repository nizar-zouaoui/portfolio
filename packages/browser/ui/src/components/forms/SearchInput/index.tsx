"use client";

import React, { useId, useRef } from "react";

import Icon from "../../Icon";
import { cx } from "../../../utils/classNames";

type InputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange" | "size"
>;

export interface ISearchInputProps extends InputProps {
  /**
   * The accessible name, saying what is searched ("Search patients"); also
   * the placeholder unless one is given. Without it the name stays the old
   * "Search input" (the tables of the dashboard rely on it).
   */
  label?: string;
  /**
   * A Field's `<label for>` names the input (pass the Field's `id` too): no
   * `aria-label`, and no placeholder unless one is given.
   */
  labelledByField?: boolean;
  value?: string;
  /** Called with the new text, and with "" when the clear button is used. */
  onValueChange?: (value: string) => void;
  /** default 40, "toolbar" (fills a table toolbar, at most 360), "lg" 48 (phones). */
  variant?: "default" | "toolbar" | "lg";
  /** @deprecated Use `value`. */
  searchTerm?: string;
  /** @deprecated Use `onValueChange`. */
  setSearchTerm?: (searchTerm: string) => void;
  /** Classes of the search (`dn-search`), the component's root. */
  className?: string;
}

/**
 * A search field (`dn-search`, a `role="search"` landmark): the search icon,
 * a `type="search"` input named by what it searches, and a clear button once
 * something is typed. Names such as O'Brien or A&B are kept as typed. Other
 * input props go to the `<input>`.
 */
const SearchInput: React.FC<ISearchInputProps> = ({
  label,
  labelledByField = false,
  value,
  onValueChange,
  variant = "default",
  searchTerm,
  setSearchTerm,
  placeholder,
  maxLength,
  className,
  disabled,
  ...rest
}) => {
  const input = useRef<HTMLInputElement>(null);
  const generated = useId();
  const text = value ?? searchTerm ?? "";
  const report = (next: string) => {
    onValueChange?.(next);
    setSearchTerm?.(next);
  };
  const oldApi = setSearchTerm !== undefined && onValueChange === undefined;
  const name = label ?? "Search input";
  return (
    <div
      className={cx("dn-search", variant !== "default" && `dn-search--${variant}`, className)}
      role="search"
    >
      <Icon name="search" className="dn-search__icon" />
      <input
        ref={input}
        id={generated}
        className="dn-search__control"
        type="search"
        aria-label={labelledByField ? undefined : name}
        placeholder={placeholder ?? (labelledByField ? undefined : label ? label : "Search...")}
        value={text}
        // The old component capped the length at 255; the design sets no cap.
        maxLength={maxLength ?? (oldApi ? 255 : undefined)}
        disabled={disabled}
        onChange={(event) => report(event.target.value)}
        {...rest}
      />
      {text && !disabled && (
        <button
          type="button"
          className="dn-search__clear"
          aria-label="Clear search"
          title="Clear search"
          onClick={() => {
            report("");
            input.current?.focus();
          }}
        >
          <Icon name="x" />
        </button>
      )}
    </div>
  );
};

export default SearchInput;
