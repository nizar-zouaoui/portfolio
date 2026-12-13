import type { Gallery } from "./types";
import BookingCard, { type BookingTime } from "../components/BookingCard";

const doctor = { name: "Dr. Amira Ben Salah", specialities: "General dentistry, Orthodontics" };
const day = "Tuesday 15 December";
const time = (label: string, taken?: boolean): BookingTime => ({
  value: `2026-12-15T${label}`,
  label,
  longLabel: `Tue 15 Dec 2026, ${label}`,
  taken,
});
const free = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"].map((label) => time(label));
const someTaken = free.map((one) => (one.label === "09:30" || one.label === "11:00" ? { ...one, taken: true } : one));
const reason = "Check-up and cleaning";

const picked = <BookingCard doctor={doctor} day={day} times={someTaken} defaultValue="2026-12-15T10:00" reason={reason} />;
const loading = <BookingCard doctor={doctor} day={day} times={[]} loading reason={reason} />;

export const gallery: Gallery = {
  root: "dn-booking",
  items: [
    picked,
    <BookingCard doctor={doctor} day={day} times={free} reason={reason} />,
    loading,
    <BookingCard doctor={doctor} day={day} times={[]} reason={reason} />,
    // Phone width.
    picked,
    // Dark theme.
    picked,
    loading,
  ],
};
