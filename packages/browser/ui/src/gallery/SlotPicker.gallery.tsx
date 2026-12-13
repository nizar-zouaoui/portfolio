import type { Gallery } from "./types";
import SlotPicker, {
  type SlotDay,
  SlotDayButton,
  SlotDays,
  SlotFooter,
  SlotPanel,
  SlotsFrame,
  type SlotTime,
} from "../components/SlotPicker";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const hrefs = { continue: () => LINK, signIn: () => LINK, signUp: () => LINK };
const reason = "Check-up and cleaning";

const times = (date: string, short: string, labels: readonly string[]): SlotTime[] =>
  labels.map((label) => ({ value: `${date}T${label}`, label, longLabel: `${short} 2026, ${label}` }));
const day = (key: string, weekday: string, dayNumber: number, labels: readonly string[], today?: boolean): SlotDay => {
  const label = `${weekday} ${dayNumber} Dec`;
  return { key, weekday, dayNumber, label, today, times: times(key, label, labels) };
};
const thursday = day("2026-12-17", "Thu", 17, [
  "09:00",
  "10:00",
  "10:30",
  "11:00",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
]);
const week: SlotDay[] = [
  day("2026-12-15", "Tue", 15, ["09:00", "10:00", "11:00", "14:00", "15:00"], true),
  day("2026-12-16", "Wed", 16, ["09:00", "09:30", "10:00", "11:00", "14:00", "15:00", "16:00"]),
  thursday,
  day("2026-12-18", "Fri", 18, ["09:00", "10:00", "11:00"]),
  // Saturday: no free time, so no button.
  day("2026-12-19", "Sat", 19, []),
  day("2026-12-20", "Sun", 20, ["09:00", "10:00", "11:00"]),
  day("2026-12-21", "Mon", 21, ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"]),
];
const ten = "2026-12-17T10:00";

const picker = (props: Partial<React.ComponentProps<typeof SlotPicker>> = {}) => (
  <SlotPicker
    days={week}
    range="Tue 15 Dec to Mon 21 Dec"
    timeZone="Africa/Tunis"
    canGoPrevious={false}
    reason={reason}
    hrefs={hrefs}
    {...props}
  />
);
const wed = week[1];
const tue = week[0];
const fri = day("2026-12-18", "Fri", 18, ["09:00"]);
const picked = thursday.times[1];

export const gallery: Gallery = {
  root: ["dn-slots", "dn-slots__day"],
  items: [
    picker({ defaultTime: ten }),
    picker(),
    picker({ defaultDay: thursday.key }),
    // The day button.
    <SlotDayButton day={wed} />,
    <SlotDayButton day={wed} className="is-hover" />,
    <SlotDayButton day={wed} className="is-focus" />,
    <SlotDayButton day={wed} selected />,
    <SlotDayButton day={tue} />,
    <SlotDayButton day={tue} selected />,
    <SlotDayButton day={fri} />,
    // Loading, no free time, failure, signed out.
    picker({ status: "loading" }),
    picker({ days: week.map((one) => ({ ...one, times: [] })) }),
    picker({ status: "error" }),
    <SlotsFrame>
      <SlotFooter picked={picked} reason={reason} signedOut hrefs={hrefs} dayOpen />
    </SlotsFrame>,
    // Phone.
    picker({ defaultTime: ten }),
    // Dark theme: the days, the times and the footer.
    <SlotsFrame>
      <SlotDays days={week} selected={thursday.key} />
      <SlotPanel day={thursday} picked={ten} />
      <SlotFooter picked={picked} reason={reason} hrefs={hrefs} dayOpen />
    </SlotsFrame>,
  ],
};
