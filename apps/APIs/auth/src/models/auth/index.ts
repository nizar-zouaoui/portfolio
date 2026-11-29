import { AuthMethods, IAuthDocument } from "@nizar-repo/auth-types";
import { Model, model, Schema } from "mongoose";

const authSchema = new Schema<IAuthDocument, Model<IAuthDocument>>(
  {
    // Account emails are case-insensitive (helpers/email.ts): stored trimmed
    // and lower-cased. Mongoose applies both setters to writes and to query
    // filters on this path; the migration and the lookup of unmigrated
    // mixed-case values use the raw collection. The unique index stays as it
    // is: on lower-cased values it is case-insensitive in effect.
    email: { type: String, unique: true, required: true, trim: true, lowercase: true },
    password: { type: String, required: true },
    authMethod: {
      type: String,
      default: AuthMethods.CLASSIC,
      enum: Object.values(AuthMethods),
    },
    userId: { type: String, ref: "User", required: true },
  },
  { timestamps: true }
);

const Auth = model("Auth", authSchema);

export default Auth;
