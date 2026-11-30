/** Lower-case letters and digits, in groups joined by single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Longest slug derived from a name, before any numeric suffix. */
export const MAX_SLUG_BASE_LENGTH = 60;

/** The slug of a practice name that has no letter or digit at all. */
export const FALLBACK_SLUG = "practice";

/**
 * The URL-safe base slug of a name: accents removed, lower-case, every run
 * of other characters turned into one hyphen, no hyphen at either end, at
 * most 60 characters. "Clinique Dentaire Élysée" becomes
 * "clinique-dentaire-elysee". A name without any Latin letter or digit gives
 * `fallback` ("practice" unless another is given, "doctor" for profiles).
 */
export const slugify = (name: string, fallback: string = FALLBACK_SLUG): string => {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_BASE_LENGTH)
    .replace(/-+$/g, "");
  return slug || fallback;
};

/** The n-th candidate for a base slug: the base itself, then base-2, base-3... */
export const slugCandidate = (base: string, attempt: number) =>
  attempt <= 1 ? base : `${base}-${attempt}`;

/**
 * The first free slug for `base`: the base itself, or base-2, base-3...
 * `takenLike(pattern)` answers the slugs already stored that match the
 * pattern `^base(-[0-9]+)?$` (letters, digits and hyphens only, so nothing in
 * it needs escaping).
 */
export const firstFreeSlug = async (
  base: string,
  takenLike: (pattern: string) => Promise<string[]>
) => {
  const taken = new Set(await takenLike(`^${base}(-[0-9]+)?$`));
  let attempt = 1;
  while (taken.has(slugCandidate(base, attempt))) attempt++;
  return slugCandidate(base, attempt);
};
