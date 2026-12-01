/**
 * Formatting shared by both apps: counts, and (see below) dates, times and
 * prices, so that every page writes them the same way.
 */

/** "1 patient", "11 patients": a count with its noun. */
export const countLabel = (
  count: number,
  singular: string,
  plural = `${singular}s`,
) => `${count} ${count === 1 ? singular : plural}`;
