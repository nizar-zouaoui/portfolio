/**
 * The type of a value once it has been sent as JSON and parsed again: what
 * every domain SDK method resolves to (see `JsonApi` in `sdk.ts`). Defined
 * once, in `@nizar-repo/shared-types/json`; passed on here so that the SDKs
 * reach it through the package they already extend.
 */
export type { Jsonified } from "@nizar-repo/shared-types/json";
