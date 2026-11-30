/** Lower-case letters and digits, in groups joined by single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Longest slug derived from a name, before any numeric suffix. */
export const MAX_SLUG_BASE_LENGTH = 60;

/** The slug of a name that has no letter or digit at all. */
export const FALLBACK_SLUG = "practice";

/**
 * The URL-safe base slug of a practice name: accents removed, lower-case,
 * every run of other characters turned into one hyphen, no hyphen at either
 * end, at most 60 characters. "Clinique Dentaire Élysée" becomes
 * "clinique-dentaire-elysee".
 */
export const slugify = (name: string): string => {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_BASE_LENGTH)
    .replace(/-+$/g, "");
  return slug || FALLBACK_SLUG;
};

/** The n-th candidate for a base slug: the base itself, then base-2, base-3... */
export const slugCandidate = (base: string, attempt: number) =>
  attempt <= 1 ? base : `${base}-${attempt}`;
