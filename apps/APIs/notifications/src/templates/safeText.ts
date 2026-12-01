/**
 * Escaping for the two places an email's content goes: the HTML body and
 * the header lines (subject, recipient name).
 */

/** HTML that is already safe: built by `html` below, never from a plain string. */
export class SafeHtml {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  toString() {
    return this.#value;
  }
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;",
};

/** Text made safe for HTML content and for a quoted attribute value. */
export const escapeHtml = (value: unknown): string =>
  String(value).replace(/[&<>"'`]/g, (character) => HTML_ESCAPES[character]);

const interpolate = (value: unknown): string => {
  if (value instanceof SafeHtml) return value.toString();
  if (Array.isArray(value)) return value.map(interpolate).join("");
  if (value === undefined || value === null || value === false) return "";
  return escapeHtml(value);
};

/**
 * Tagged template for HTML bodies: every interpolated value is escaped,
 * except HTML that this tag built itself, so a template cannot forget to
 * escape a data value.
 *
 *   html`<p>Hello ${data.name}</p>`
 */
export const html = (strings: TemplateStringsArray, ...values: unknown[]): SafeHtml =>
  new SafeHtml(
    strings.reduce(
      (result, part, index) => result + part + (index < values.length ? interpolate(values[index]) : ""),
      ""
    )
  );

/** C0 and C1 control characters (CR and LF among them), DEL, and the Unicode line and paragraph separators. */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g;

/**
 * Text for a header line (a subject, a display name): every run of control
 * characters becomes one space, so a value can never end the line and add a
 * header or a recipient. Spaces are collapsed, the result is trimmed and cut
 * to `maxLength` characters.
 */
export const headerText = (value: string, maxLength: number): string => {
  const oneLine = value.replace(CONTROL_CHARACTERS, " ").replace(/\s+/g, " ").trim();
  // Whole characters (code points), never half of a surrogate pair.
  return Array.from(oneLine).slice(0, maxLength).join("").trim();
};

/** Whether `value` holds a control character (see CONTROL_CHARACTERS). */
export const hasControlCharacters = (value: string): boolean => {
  CONTROL_CHARACTERS.lastIndex = 0;
  return CONTROL_CHARACTERS.test(value);
};
