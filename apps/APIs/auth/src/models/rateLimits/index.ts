import { model, Schema } from "mongoose";

/**
 * One counter of the login and sign-up rate limits (helpers/rateLimit).
 * `_id` is a SHA-256 of the limit's name and its subject (address, or email
 * and address), never a raw email. MongoDB deletes a counter by itself once
 * `expiresAt` has passed (TTL index; its monitor runs about once a minute, so
 * the code also treats a counter past `expiresAt` as expired).
 */
export interface IRateLimitCounter {
  _id: string;
  count: number;
  expiresAt: Date;
  /**
   * Set on counters that can be cleared together: every email + address
   * login counter of one email carries the SHA-256 of that email alone, so a
   * password reset clears them from every network address.
   */
  group?: string;
}

const rateLimitSchema = new Schema<IRateLimitCounter>(
  {
    _id: { type: String, required: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
    group: { type: String, required: false },
  },
  { versionKey: false }
);
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
rateLimitSchema.index({ group: 1 }, { sparse: true, name: "counters_of_group" });

const RateLimit = model<IRateLimitCounter>(
  "RateLimit",
  rateLimitSchema,
  "ratelimits"
);

/**
 * The counters' collection in the raw driver, typed with their string `_id`
 * (the model's own `collection` is typed for ObjectId ids). The rate-limit
 * helpers use it for update pipelines, which Mongoose 9 refuses. It is the
 * very collection object of the model: the connection keeps one per name.
 */
export const rateLimitCounters = () =>
  RateLimit.db.collection<IRateLimitCounter>(RateLimit.collection.collectionName);

export default RateLimit;
