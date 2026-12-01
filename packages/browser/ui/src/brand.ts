/**
 * Product name shown across the client and dashboard apps. It is defined
 * once in @nizar-repo/shared-types/brand, which server code (the
 * notifications API's email layout) reads too: change it there.
 *
 * Next.js server components must import this file directly
 * (`@nizar-repo/ui/src/brand`): the package entry also exports client-only
 * components, which cannot be pulled into a server component.
 */
export { APP_NAME } from "@nizar-repo/shared-types/brand";

/** One-line description of the product, used for page metadata. */
export const APP_DESCRIPTION =
  "Dental clinic management: patients, treatments, appointments and payments in one place.";
