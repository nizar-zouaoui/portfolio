import type { Gallery } from "./types";
import FeatureCard, { FeatureRow } from "../components/FeatureCard";

const find = (
  <FeatureCard icon="map-pin" title="Find a dentist near you">
    Search by city, by name or by speciality.
  </FeatureCard>
);
const profile = (
  <FeatureCard icon="user-circle" title="See the profile">
    Specialities, languages, a short bio, and the practice's address and phone.
  </FeatureCard>
);
const book = (
  <FeatureCard icon="calendar-check" title="Book online">
    Pick a reason for the visit and a free time. Cancel online until the practice's deadline.
  </FeatureCard>
);

const row = (
  <FeatureRow>
    {find}
    {profile}
    {book}
  </FeatureRow>
);

export const gallery: Gallery = {
  root: "dn-feature-row",
  items: [
    row,
    <FeatureRow>
      {find}
      {book}
    </FeatureRow>,
    // Dark theme.
    row,
  ],
};
