import { model, Schema } from "mongoose";

/**
 * One document per one-off start-up migration that has run on this
 * database, keyed by the migration's name. A migration listed here never
 * runs again (see helpers/seed/runOnce.ts).
 */
export interface IAppliedMigration {
  _id: string;
  appliedAt: Date;
}

const appliedMigrationSchema = new Schema<IAppliedMigration>(
  {
    _id: { type: String, required: true },
    appliedAt: { type: Date, required: true },
  },
  { versionKey: false }
);

const AppliedMigration = model<IAppliedMigration>(
  "AppliedMigration",
  appliedMigrationSchema,
  "appliedmigrations"
);

export default AppliedMigration;
