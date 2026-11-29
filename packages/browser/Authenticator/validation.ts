/**
 * Email check shared by both forms: a local part, an "@" and a dotted domain
 * whose last label is a top-level domain of two or more letters (so long
 * ones such as ".photography" are accepted).
 */
export const EMAIL_PATTERN =
  /^[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i;
