import type { Gallery } from "./types";
import DoctorCard, { DoctorList, DoctorProfileHeader } from "../components/DoctorCard";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";

const amira = {
  name: "Dr. Amira Ben Salah",
  href: LINK,
  specialities: ["General dentistry", "Orthodontics"],
  place: "Clinique Dentaire du Lac, Tunis",
};
const mohamed = {
  name: "Dr. Mohamed Amine Ben Abdelkader",
  // The preview writes "MB"; the Avatar rule (first and last word) gives "MA".
  initials: "MB",
  href: LINK,
  specialities: ["General dentistry", "Endodontics"],
  place: "Cabinet du Docteur Mohamed Amine Ben Abdelkader, Monastir",
};
const hela = {
  name: "Dr. Hela Mejri",
  href: LINK,
  specialities: "Paediatric dentistry",
  place: "Cabinet Dentaire Mejri, Sfax",
};
const profile = (phone?: boolean) => (
  <DoctorProfileHeader
    name="Dr. Amira Ben Salah"
    specialities="General dentistry, Orthodontics"
    place="Clinique Dentaire du Lac, Tunis"
    phoneNumber="+216 71 234 567"
    backHref={LINK}
    phone={phone}
  />
);

export const gallery: Gallery = {
  root: ["dn-doctor", "dn-doctor-list"],
  items: [
    <DoctorCard {...amira} />,
    <DoctorCard {...amira} className="is-hover" />,
    <DoctorCard {...amira} linkClassName="is-focus" />,
    <DoctorCard {...mohamed} />,
    <DoctorList>
      <DoctorCard {...amira} />
      <DoctorCard {...hela} />
      <DoctorCard {...mohamed} />
    </DoctorList>,
    profile(),
    // Phone.
    <DoctorCard {...amira} phone />,
    profile(true),
    // Dark theme.
    <DoctorCard {...amira} />,
    <DoctorCard {...hela} className="is-hover" />,
    profile(),
  ],
};
