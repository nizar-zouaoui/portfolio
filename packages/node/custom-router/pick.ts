/**
 * Copies only `keys` that are present in `source`. Update and create routes
 * use it so a request body can never write a field its route does not allow
 * (mass assignment).
 */
export const pick = <T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[]
): Pick<T, K> => {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined)
      result[key] = source[key];
  }
  return result;
};
