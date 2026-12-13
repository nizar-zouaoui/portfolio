import type { Gallery } from "./types";
import SearchInput from "../components/forms/SearchInput";

const ignore = () => {};

const search = (props: { value?: string; className?: string; disabled?: boolean; variant?: "toolbar" | "lg" } = {}) => (
  <SearchInput
    label="Search patients"
    value={props.value ?? ""}
    onValueChange={ignore}
    className={props.className}
    disabled={props.disabled}
    variant={props.variant}
  />
);

export const gallery: Gallery = {
  root: "dn-search",
  items: [
    // States
    search(),
    search({ className: "is-hover" }),
    search({ value: "Leila", className: "is-focus" }),
    search({ value: "Trabelsi" }),
    search({ disabled: true }),
    // In a toolbar, on a phone
    search({ variant: "toolbar" }),
    search({ variant: "lg" }),
    // Dark theme
    search(),
    search({ value: "Leila", className: "is-focus" }),
    search({ disabled: true }),
  ],
};
