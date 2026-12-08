/**
 * The type of a value of type `T` once it has been sent as JSON and parsed
 * again (an API answer as its caller reads it), as JSON.stringify does it:
 *
 * - a value with a `toJSON()` becomes what that returns, converted in turn
 *   (a `Date` or a Mongo `ObjectId` becomes a string);
 * - arrays (and tuples) are converted element by element, other objects
 *   (records too) member by member, keeping optional and readonly members;
 * - strings, numbers, booleans, `null`, `undefined` and `unknown` stay as
 *   they are, and unions are converted member by member.
 *
 * Not modelled, because no API answer holds them: a `Map` or `Set` (JSON
 * turns it into `{}`), function members (JSON leaves them out) and an
 * `undefined` array element (JSON writes `null`).
 *
 * `@nizar-repo/server-sdk/json` passes this type on to the SDKs, whose
 * every answer is typed with it.
 */
export type Jsonified<T> = T extends { toJSON(): infer R }
  ? Jsonified<R>
  : T extends object
    ? { [K in keyof T]: Jsonified<T[K]> }
    : T;
