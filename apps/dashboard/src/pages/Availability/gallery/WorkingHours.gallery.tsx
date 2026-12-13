// The WorkingHours gallery: compared with docs/design/previews/WorkingHours.html
// by the ui package's harness (see gallery.test.tsx next to it).
import type { Gallery } from "@nizar-repo/ui/src/gallery/types";

import {
  ClosedDaysList,
  type ClosedPeriod,
  type HoursDay,
  HoursWeek,
} from "../WorkingHoursEditor";

const range = (startTime: string, endTime: string) => ({ startTime, endTime });

const monday: HoursDay = {
  key: 1,
  name: "Monday",
  ranges: [range("09:00", "13:00"), range("14:00", "18:00")],
};
const tuesday: HoursDay = { key: 2, name: "Tuesday", ranges: [range("09:00", "17:00")] };
const sunday: HoursDay = { key: 0, name: "Sunday", ranges: [] };

const week: HoursDay[] = [
  monday,
  tuesday,
  { key: 3, name: "Wednesday", ranges: [range("09:00", "17:00")] },
  { key: 4, name: "Thursday", ranges: [range("09:00", "17:00")] },
  { key: 5, name: "Friday", ranges: [range("09:00", "12:00"), range("14:30", "18:00")] },
  { key: 6, name: "Saturday", ranges: [range("09:00", "13:00")] },
  sunday,
];

const errors: HoursDay[] = [
  {
    key: 3,
    name: "Wednesday",
    ranges: [range("14:00", "12:00")],
    error: { index: 0, message: "The end must be after the start", invalid: "end" },
  },
  {
    key: 4,
    name: "Thursday",
    ranges: [range("09:00", "13:00"), range("13:00", "17:00")],
    error: {
      index: 1,
      message: "Ranges of one day must not overlap or touch; join them into one range",
      invalid: "end",
    },
  },
];

const periods: ClosedPeriod[] = [
  { id: "a", period: "Thu 24 Dec 2026", reason: "Training day" },
  { id: "b", period: "Thu 31 Dec 2026 to Sat 2 Jan 2027" },
];

export const gallery: Gallery = {
  root: ["dn-hours", "dn-hours-closed"],
  items: [
    // The week: open days with one or two ranges, a closed day
    <HoursWeek days={week} />,
    // Range errors
    <HoursWeek days={errors} />,
    // Read only
    <HoursWeek days={[monday, sunday]} readOnly />,
    // Closed days
    <ClosedDaysList periods={periods} />,
    // Phone
    <HoursWeek days={[monday, tuesday, sunday]} />,
    // Dark theme
    <HoursWeek days={[monday]} />,
    <ClosedDaysList periods={periods} />,
  ],
};
