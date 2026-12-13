/** How an appointment status reads in both apps (the shared wording). */
export { appointmentStatusLabel } from "@nizar-repo/ui";

/** "15 minutes", "1 hour", "1 hour 30 minutes". */
export const durationLabel = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours && `${hours} hour${hours > 1 ? "s" : ""}`,
    rest && `${rest} minutes`,
  ]
    .filter(Boolean)
    .join(" ");
};

/** The notes' longest length; the count under the field says how much is used. */
export const NOTES_MAX_LENGTH = 1000;

export const APPOINTMENT_GUIDELINES = [
  "Select the start and the duration; new appointments cannot be on a past day",
  "Provide detailed notes about the patient's condition or treatment plan",
  "Add all medical procedures that will be performed",
  "Specify affected teeth using standard dental notation (e.g., 24, 25-26)",
  "The total cost is calculated from the selected procedures, and you can change it",
] as const;
