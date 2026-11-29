/**
 * Safe object property access utilities
 */

/**
 * Safely gets a value from an object using a dot-notation path
 * Prevents prototype pollution and unsafe property access
 */
export function safeGetValueByPath(obj: any, path: string): any {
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

  return keys.reduce((current, key) => {
    if (
      current &&
      typeof current === "object" &&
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
export function safeRenderContent(value: any): string {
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
