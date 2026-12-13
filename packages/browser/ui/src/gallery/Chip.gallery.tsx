import type { Gallery } from "./types";
import Chip from "../components/Chip";

const states = (variant: "time" | "suggestion", label: string) => [
  <Chip variant={variant}>{label}</Chip>,
  <Chip variant={variant} className="is-hover">{label}</Chip>,
  <Chip variant={variant} className="is-focus">{label}</Chip>,
  <Chip variant={variant} className="is-pressed">{label}</Chip>,
  <Chip variant={variant} selected>{label}</Chip>,
  <Chip variant={variant} disabled>{label}</Chip>,
];

const times = (list: string[], picked: string, taken: string[] = [], size: "md" | "lg" = "md") =>
  list.map((time) => (
    <Chip size={size} selected={time === picked} disabled={taken.includes(time)}>
      {time}
    </Chip>
  ));

const suggestion = (label: string) => <Chip variant="suggestion">{label}</Chip>;

export const gallery: Gallery = {
  root: "dn-chip",
  items: [
    ...states("time", "09:00"),
    ...states("suggestion", "Orthodontics"),
    // A wrapping group (ChipGroup holds them; each chip is one instance)
    ...times(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30"], "10:00"),
    ...["Implants", "Endodontics", "Periodontics", "Paediatric dentistry", "Oral surgery", "Cosmetic dentistry"].map(
      suggestion,
    ),
    // Three-column grid, with taken times
    ...times(
      ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00"],
      "10:00",
      ["10:30", "11:30"],
    ),
    // Phone size
    ...times(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"], "10:00", [], "lg"),
    // Dark theme
    <Chip>09:00</Chip>,
    <Chip className="is-hover">09:30</Chip>,
    <Chip selected>10:00</Chip>,
    <Chip className="is-focus">11:00</Chip>,
    <Chip disabled>10:30</Chip>,
    <Chip variant="suggestion">Implants</Chip>,
    <Chip variant="suggestion" selected>Implants</Chip>,
  ],
};
