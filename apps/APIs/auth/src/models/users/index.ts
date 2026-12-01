import { LeanUserDocument } from "@nizar-repo/auth-types";
import { Model, model, Schema } from "mongoose";

const userSchema = new Schema<LeanUserDocument, Model<LeanUserDocument>>(
  {
    // Account emails are case-insensitive (helpers/email.ts): stored trimmed
    // and lower-cased. Mongoose applies both setters to writes and to query
    // filters on this path; the migration and the lookup of unmigrated
    // mixed-case values use the raw collection. The unique index stays as it
    // is: on lower-cased values it is case-insensitive in effect.
    email: { type: String, unique: true, required: true, trim: true, lowercase: true },
    username: { type: String, unique: true, required: true },
    roleId: { type: String, ref: "Role", required: true },
    auths: [{ type: String, ref: "Auth", required: true }],
    // The practice the account belongs to (a 24-hex id of the practices
    // API). The admin route PATCH /users/:id sets or clears it; the
    // practices API's service route POST /users/:id/practice-membership sets
    // it together with the DOCTOR role when a doctor application is approved.
    practiceId: { type: String, required: false },
    // The account's own patient profile (PATCH /users/me), validated by
    // validators/users with @nizar-repo/shared-types/profile. Never in a token.
    fullName: { type: String, required: false },
    // A calendar date "YYYY-MM-DD" (no time, no zone).
    birthDate: { type: String, required: false },
    phoneNumber: { type: String, required: false },
    // Email confirmation (email step 2): set when a confirmation link of the
    // current address is used; absent means not confirmed. Copied into
    // every access token as `emailConfirmed` (services/auth).
    emailConfirmedAt: { type: Date, required: false },
    // A new address asked for through PATCH /users/me, waiting for its own
    // link (services/emailLinks). Not unique: it is checked against every
    // account when asked for and again when confirmed.
    pendingEmail: { type: String, required: false, trim: true, lowercase: true },
  },
  { timestamps: true }
);

const User = model("User", userSchema);

export default User;
