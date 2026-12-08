/**
 * Safe object property access utilities
 */

/** Whether a value is an object whose properties can be read by name. */
const isIndexable = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/**
 * Safely gets a value from an object using a dot-notation path
 * Prevents prototype pollution and unsafe property access
 */
export function safeGetValueByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== "object" || !path || typeof path !== "string") {
    return undefined;
  }

  const keys = path
    .replace(/\[(\w+)\]/g, ".$1") // Convert array notation to dot notation
    .replace(/^\./, "") // Remove leading dot
    .split(".");

  // Refuse the whole path, not just the key: dropping a dangerous key would
  // return the parent object instead of nothing.
  const isSafeKey = (key: string) =>
    /^[a-zA-Z_$][a-zA-Z0-9_$]*$|^\d+$/.test(key) &&
    key !== "__proto__" &&
    key !== "constructor" &&
    key !== "prototype" &&
    !key.includes("__"); // Avoid dunder methods
  if (!keys.every(isSafeKey)) return undefined;

  return keys.reduce<unknown>((current, key) => {
    if (
      isIndexable(current) &&
      Object.prototype.hasOwnProperty.call(current, key)
    ) {
      return current[key];
    }
    return undefined;
  }, obj);
}

/**
 * Converts a value to the text shown in a table cell.
 *
 * Strings are returned unchanged: React escapes text when it renders it, so
 * escaping here as well would show `O'Brien` as `O&#x27;Brien`.
 */
export function safeRenderContent(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch (e) {
      return "[Object]";
    }
  }

  return String(value);
}
