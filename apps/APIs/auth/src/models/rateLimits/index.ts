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
}

const rateLimitSchema = new Schema<IRateLimitCounter>(
  {
    _id: { type: String, required: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false }
);
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit = model<IRateLimitCounter>(
  "RateLimit",
  rateLimitSchema,
  "ratelimits"
);

export default RateLimit;
