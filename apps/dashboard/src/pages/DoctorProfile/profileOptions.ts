/** Offered as one-click choices; any other text is accepted too. */
export const SUGGESTED_SPECIALITIES = [
  "General dentistry",
  "Orthodontics",
  "Implants",
  "Endodontics",
  "Periodontics",
  "Paediatric dentistry",
  "Oral surgery",
  "Cosmetic dentistry",
] as const;

export const SUGGESTED_LANGUAGES = [
  "Arabic",
  "French",
  "English",
  "German",
  "Italian",
  "Spanish",
] as const;

export const LISTING_EXPLANATION =
  "When this is on, anyone can find your profile in the public doctor search and open its page without signing in; it shows the fields above and your practice's name, address and phone number.";

/** Where the client app shows the profile: same origin, /doctors/<slug>. */
export const publicProfileUrl = (
  slug: string,
  origin = window.location.origin,
) => new URL(`/doctors/${encodeURIComponent(slug)}`, origin).toString();
