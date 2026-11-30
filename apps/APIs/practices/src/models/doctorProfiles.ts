import {
  DoctorProfileModel,
  LeanDoctorProfileDocument,
} from "@nizar-repo/practices-types";
import { model, Schema } from "mongoose";

import { SLUG_PATTERN } from "helpers/slug";

/**
 * A doctor's public profile, one per account. `userId` and `practiceId` come
 * from the doctor's token; the slug is set once, when the profile is created.
 * Whether it appears in the public search is decided at read time: listed
 * AND its practice ACTIVE (see helpers/publicDoctors.ts).
 */
const doctorProfilesSchema = new Schema<LeanDoctorProfileDocument, DoctorProfileModel>(
  {
    userId: { type: String, required: true },
    practiceId: { type: String, required: true },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: SLUG_PATTERN,
    },
    displayName: { type: String, required: true, trim: true },
    title: { type: String, trim: true },
    specialities: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    bio: { type: String, trim: true },
    isListed: { type: Boolean, required: true, default: false },
  },
  { timestamps: true }
);

/** One profile per account: a second concurrent first save fails on this index. */
export const ONE_PROFILE_PER_ACCOUNT_INDEX = {
  key: { userId: 1 },
  options: { unique: true, name: "one_profile_per_account" },
} as const;

doctorProfilesSchema.index(
  ONE_PROFILE_PER_ACCOUNT_INDEX.key,
  ONE_PROFILE_PER_ACCOUNT_INDEX.options
);
doctorProfilesSchema.index({ slug: 1 }, { unique: true });
// The public search: listed profiles, in name order.
doctorProfilesSchema.index({ isListed: 1, displayName: 1 });

const DoctorProfiles = model<LeanDoctorProfileDocument, DoctorProfileModel>(
  "DoctorProfiles",
  doctorProfilesSchema,
  "doctorprofiles"
);

export default DoctorProfiles;
