import type { Gallery } from "./types";
import PickList, { PickListAction, PickListButton, PickListRow } from "../components/PickList";

const PATIENTS = [
  { name: "Karim Mansour", meta: "Born 2 Nov 1975 · 22345678" },
  { name: "Leila Trabelsi", meta: "Born 14 Mar 1988 · 21234567" },
  { name: "Sonia Jebali", meta: "Born 21 Jul 1994 · 23456789" },
];

const patientsFound = (hovered?: string) => (
  <PickList label="Patients found">
    {PATIENTS.map((patient) => (
      <PickListButton
        key={patient.name}
        name={patient.name}
        meta={patient.meta}
        aria-label={`Choose ${patient.name}`}
        className={patient.name === hovered ? "is-hover" : undefined}
      />
    ))}
  </PickList>
);

const state = (label: string, className?: string, disabled?: boolean) => (
  <PickList label={label}>
    <PickListButton
      name="Karim Mansour"
      meta="Born 2 Nov 1975 · 22345678"
      aria-label="Choose Karim Mansour"
      className={className}
      disabled={disabled}
    />
  </PickList>
);

const NO_FILE = "This patient record has no appointments file to link to.";

const bestMatch = (linking = false) => (
  <PickListRow
    name="Nadia Ferchichi"
    meta="Born 17 Apr 1990 · +216 52 123 456 · nadia.ferchichi@example.test"
    match="Matches: Name, Birth date, Phone"
    action={
      <PickListAction loading={linking} loadingLabel="Linking...">
        Link to this patient
      </PickListAction>
    }
  />
);

const possibleMatches = (
  <PickList label="Possible matches">
    {bestMatch()}
    <PickListRow
      name="Nadia Ferchichi"
      meta="Born 17 Apr 1990 · 52123456"
      match="Matches: Name, Birth date"
      note={NO_FILE}
      action={
        <PickListAction disabled title={NO_FILE}>
          Link to this patient
        </PickListAction>
      }
    />
  </PickList>
);

const whoAreYou = (
  <PickList roomy label="Who are you?">
    <PickListButton icon="user" name="I am a patient" meta="Create your account." />
    <PickListButton
      icon="office-building"
      name="I am a dentist"
      meta="Create your account and apply for your practice; an administrator approves it."
    />
  </PickList>
);

export const gallery: Gallery = {
  root: "dn-picklist",
  items: [
    patientsFound(),
    // In the dialog, under the search
    patientsFound(),
    // Row states
    state("Default"),
    state("Hover", "is-hover"),
    state("Focus (ring inside the row)", "is-focus"),
    state("Pressed", "is-pressed"),
    state("Selected", "is-selected"),
    state("Disabled", undefined, true),
    // Rows with an action
    possibleMatches,
    possibleMatches,
    // Loading, nothing found, linking
    <PickList loading="Looking for possible matches..." />,
    <PickList empty="No patient of the practice has the same birth date and name, or the same phone." />,
    <PickList empty="No patient found." />,
    <PickList label="Possible matches">{bestMatch(true)}</PickList>,
    // Roomy
    whoAreYou,
    // Phone
    patientsFound(),
    possibleMatches,
    whoAreYou,
    // Dark theme
    patientsFound("Leila Trabelsi"),
    possibleMatches,
  ],
};
