import type { Gallery } from "./types";
import Badge from "../components/Badge";
import { Switch } from "../components/forms/Switch";
import PatientCard, { PatientCardAction, PatientList, PatientListBar, PatientSort } from "../components/PatientCard";

const bar = (archived: boolean) => (
  <PatientListBar>
    <Switch label="Show archived" checked={archived} />
    <PatientSort>Name, A to Z</PatientSort>
  </PatientListBar>
);

const active = (name: string, phone: string, email: string | undefined, born: string) => (
  <PatientCard
    key={name}
    name={name}
    nameHref="#"
    phone={phone}
    email={email}
    born={born}
    actions={
      <>
        <PatientCardAction icon="calendar">Appointments</PatientCardAction>
        <PatientCardAction icon="edit">Edit</PatientCardAction>
        <PatientCardAction icon="archive" variant="destructive-quiet">
          Archive
        </PatientCardAction>
      </>
    }
  />
);

const hatem = (
  <PatientCard
    archived
    name="Hatem Cherif"
    nameHref="#"
    badge={<Badge tone="neutral">Archived</Badge>}
    phone="25 902 114"
    email="hatem.cherif@example.test"
    born="Born 12 Apr 1972 · Age: 54 years"
    actions={
      <>
        <PatientCardAction icon="calendar">Appointments</PatientCardAction>
        <PatientCardAction icon="restore">Restore</PatientCardAction>
      </>
    }
  />
);

const ines = active("Ines Gharbi", "25 678 901", "ines.gharbi@example.test", "Born 9 Jan 1991 · Age: 35 years");

export const gallery: Gallery = {
  root: ["dn-patient-list__bar", "dn-patient-list"],
  items: [
    bar(false),
    <PatientList aria-label="Patients">
      {ines}
      {active("Karim Mansour", "22 345 678", undefined, "Born 2 Nov 1975 · Age: 51 years")}
      {active("Leila Trabelsi", "21 234 567", "leila.trabelsi@example.test", "Born 14 Mar 1988 · Age: 38 years")}
    </PatientList>,
    // Long name
    bar(false),
    <PatientList aria-label="Patients">
      {active(
        "Mohamed Amine Ben Abdelkader El Ouaer",
        "29 012 345",
        "mohamed.amine.ben.abdelkader.el.ouaer@clinique-dentaire-du-lac.example.test",
        "Born 8 Aug 1979 · Age: 47 years",
      )}
    </PatientList>,
    // Archived
    bar(true),
    <PatientList aria-label="Patients">{hatem}</PatientList>,
    // Dark theme
    bar(true),
    <PatientList aria-label="Patients">
      {ines}
      {hatem}
    </PatientList>,
  ],
};
