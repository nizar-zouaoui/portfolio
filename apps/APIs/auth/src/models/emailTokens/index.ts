import type { EmailTokenPurpose } from "@nizar-repo/auth-types/security/emailConfirmation";
import { model, Schema, Types } from "mongoose";

/**
 * One one-time email link (services/emailLinks): confirming the account's
 * address, confirming a new address, and later resetting a password, each
 * its own `purpose`. Only the SHA-256 hash of the token is stored; the token
 * itself exists only in the email (and in the notifications API's outbox
 * until that email is sent).
 *
 * - `email`: the address the link was issued for. The link is void as soon
 *   as that address is no longer the one it would confirm.
 * - `expiresAt`: the link's end; MongoDB deletes the record some time after
 *   it (TTL index; the code also refuses a record past `expiresAt`).
 * - `usedAt`: set once, by the one atomic update that uses the link, or
 *   when a newer link of the same account and purpose replaces it.
 */
export interface IEmailToken {
  _id: Types.ObjectId;
  userId: string;
  purpose: EmailTokenPurpose;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

export const EMAIL_TOKEN_HASH_INDEX = "one_record_per_token_hash";

const emailTokenSchema = new Schema<IEmailToken>(
  {
    userId: { type: String, required: true },
    purpose: { type: String, required: true },
    email: { type: String, required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, required: false },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false }
);
emailTokenSchema.index({ tokenHash: 1 }, { unique: true, name: EMAIL_TOKEN_HASH_INDEX });
emailTokenSchema.index({ userId: 1, purpose: 1 }, { name: "tokens_of_account_and_purpose" });
emailTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "email_tokens_expire" });

const EmailToken = model<IEmailToken>("EmailToken", emailTokenSchema, "emailtokens");

export default EmailToken;
