import type { Gallery } from "./types";
import DateTile from "../components/DateTile";

export const gallery: Gallery = {
  root: "dn-date-tile",
  items: [
    <DateTile date="2026-12-15T09:00:00+01:00" timeZone="Africa/Tunis" />,
    <DateTile date="2026-12-03T09:00:00+01:00" timeZone="Africa/Tunis" />,
    <DateTile weekday="Mon" day={28} month="Dec" />,
    // Beside its text
    <DateTile date="2026-12-15T09:00:00+01:00" timeZone="Africa/Tunis" />,
    // Dark theme
    <DateTile weekday="Tue" day="15" month="Dec" />,
  ],
};
