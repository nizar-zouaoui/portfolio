import type { Gallery } from "./types";
import SegmentedControl, { type SegmentedOption } from "../components/SegmentedControl";

type View = "day" | "week" | "month";

const ignore = () => {};

const view = (
  value: View,
  states: Partial<Record<View, string>> = {},
  props: { size?: "sm" | "md" | "lg"; full?: boolean; disabled?: boolean; month?: boolean } = {},
) => {
  const options: SegmentedOption<View>[] = [
    { value: "day", label: "Day", className: states.day },
    { value: "week", label: "Week", className: states.week },
  ];
  if (props.month) options.push({ value: "month", label: "Month", className: states.month });
  return (
    <SegmentedControl
      label="View"
      options={options}
      value={value}
      onChange={ignore}
      size={props.size}
      full={props.full}
      disabled={props.disabled}
    />
  );
};

export const gallery: Gallery = {
  root: "dn-segmented",
  items: [
    // States
    view("week"),
    view("week", { day: "is-hover" }),
    view("week", { week: "is-focus" }),
    view("week", { day: "is-pressed" }),
    view("week", {}, { disabled: true }),
    // Sizes and three choices
    view("day", {}, { size: "sm" }),
    view("day"),
    view("day", {}, { size: "lg" }),
    view("day", {}, { month: true }),
    // Full width
    view("day", {}, { size: "lg", full: true }),
    // Dark theme
    view("week"),
    view("week", { day: "is-hover" }),
    view("week", { week: "is-focus" }),
    view("week", {}, { disabled: true }),
    view("day", {}, { size: "sm" }),
  ],
};
