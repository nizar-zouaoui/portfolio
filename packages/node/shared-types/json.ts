/**
 * The type of a value of type `T` once it has been sent as JSON and parsed
 * again (an API answer as its caller reads it): a value with a `toJSON()`
 * becomes what that returns (a `Date` or a Mongo `ObjectId` becomes a
 * string), arrays and objects are converted member by member, and strings,
 * numbers, booleans and `null` stay as they are.
 */
export type Jsonified<T> = T extends { toJSON(): infer R }
  ? R
  : T extends readonly (infer U)[]
    ? Jsonified<U>[]
    : T extends object
      ? { [K in keyof T]: Jsonified<T[K]> }
      : T;
