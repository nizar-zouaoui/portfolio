/** Adds `tag` (trimmed) to `tags` unless it is empty or already there, ignoring case. */
export const addTag = (tags: string[], tag: string): string[] => {
  const value = tag.trim();
  if (!value) return tags;
  const key = value.toLocaleLowerCase("en");
  return tags.some((existing) => existing.toLocaleLowerCase("en") === key)
    ? tags
    : [...tags, value];
};
