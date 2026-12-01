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
