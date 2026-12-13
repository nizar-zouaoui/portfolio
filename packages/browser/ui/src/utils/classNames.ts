/** Joins the class names that are set: `cx("dn-button", busy && "is-loading", className)`. */
export const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ");
