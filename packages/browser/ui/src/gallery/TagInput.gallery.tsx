import type { Gallery } from "./types";
import { TagInputField } from "../components/forms/TagInput";

const ignore = () => {};

const FIRST = ["General dentistry", "Orthodontics", "Implants", "Endodontics"];
const MORE = ["Implants", "Endodontics", "Periodontics", "Paediatric dentistry", "Oral surgery", "Cosmetic dentistry"];

const specialities = (
  value: string[],
  suggestions: string[],
  o: { box?: string; draft?: string; error?: string; disabled?: boolean } = {},
) => (
  <TagInputField
    label="Specialities"
    value={value}
    onChange={ignore}
    suggestions={suggestions}
    boxClassName={o.box}
    draft={o.draft}
    error={o.error}
    disabled={o.disabled}
  />
);

const REMOVE_BUTTONS = ["div.dn-field > div.dn-taginput[0] > div.dn-taginput__box[0] > span.dn-taginput__tag"];

export const gallery: Gallery = {
  root: "dn-field",
  items: [
    // Typing, with tags and suggestions
    specialities(["General dentistry", "Orthodontics"], MORE, { box: "is-focus", draft: "Endo" }),
    // States
    specialities([], FIRST),
    specialities(["General dentistry"], FIRST),
    <TagInputField
      label="Languages"
      value={["French", "Arabic", "English"]}
      onChange={ignore}
      suggestions={["French", "Arabic", "English", "German", "Italian"]}
      help="The languages you speak with patients."
    />,
    specialities([], FIRST, { box: "is-hover" }),
    specialities([], FIRST, { error: "Add at least one speciality" }),
    specialities(["General dentistry", "Orthodontics"], FIRST, { disabled: true }),
    // Dark theme
    specialities(["General dentistry", "Orthodontics"], ["Implants", "Endodontics", "Periodontics"], {
      box: "is-focus",
      draft: "Endo",
    }),
    specialities([], ["Implants", "Endodontics"], { error: "Add at least one speciality" }),
    specialities(["General dentistry"], ["Implants", "Endodontics"], { disabled: true }),
  ],
  exceptions: [6, 9].map((index) => ({
    index,
    reason:
      "the preview leaves the remove buttons of a disabled tag input enabled (its suggestions are disabled); the component disables them too",
    allow: REMOVE_BUTTONS,
  })),
};
