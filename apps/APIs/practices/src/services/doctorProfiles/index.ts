import { pick } from "@nizar-repo/custom-router/pick";
import {
  DoctorProfileMineBody,
  LeanDoctorProfileDocument,
  PRACTICE_STATUS,
  PublicDoctor,
  PublicDoctorsPage,
} from "@nizar-repo/practices-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { isPracticeId } from "@nizar-repo/shared-types/practices";
import createHttpError from "http-errors";
import DoctorProfiles from "models/doctorProfiles";
import Practices from "models/practices";

import {
  PUBLIC_DOCTORS_COLLATION,
  publicDoctorPipeline,
  publicDoctorsByIdPipeline,
  PublicDoctorsFilters,
  publicDoctorsPipeline,
} from "helpers/publicDoctors";
import { firstFreeSlug, SLUG_PATTERN,slugify } from "helpers/slug";

/** The fields a doctor may write on its own profile; everything else is ignored. */
export const WRITABLE_PROFILE_FIELDS = [
  "displayName",
  "title",
  "specialities",
  "languages",
  "bio",
  "isListed",
] as const;

/** The slug of a display name without any Latin letter or digit. */
export const FALLBACK_DOCTOR_SLUG = "doctor";

export const PROFILE_NOT_FOUND_MESSAGE = "Doctor profile not found";
export const DOCTOR_NOT_FOUND_MESSAGE = "Doctor not found";
export const LISTING_REFUSED_MESSAGE =
  "Your practice is not active, so your profile cannot be listed in the doctor search";

/** How often a first save retries when a concurrent save took the same slug. */
const SLUG_RETRIES = 5;

type DuplicateKeyError = { code?: number; keyPattern?: Record<string, unknown> };
const isDuplicateKey = (error: unknown, field: string) =>
  (error as DuplicateKeyError)?.code === 11000 &&
  !!(error as DuplicateKeyError).keyPattern?.[field];

/** Who the profile belongs to: both from the verified token only. */
export type ProfileOwner = { userId: string; practiceId: string };

const freeDoctorSlug = (displayName: string) =>
  firstFreeSlug(slugify(displayName, FALLBACK_DOCTOR_SLUG), async (pattern) =>
    (await DoctorProfiles.find({ slug: { $regex: pattern } }, { slug: 1 }).lean()).map(
      ({ slug }) => slug
    )
  );

/** A practice id the profile can belong to; anything else is "no practice". */
const assertPracticeId = (practiceId: string) => {
  if (!isPracticeId(practiceId)) throw createHttpError(403, "No practice");
};

/** The caller's own profile (by its account), 404 before the first save. */
export const getMyProfile = async ({ userId }: ProfileOwner) => {
  const profile = await DoctorProfiles.findOne({ userId }).lean();
  if (!profile) throw createHttpError(404, PROFILE_NOT_FOUND_MESSAGE);
  return profile;
};

/** Listing needs the caller's practice to exist and be ACTIVE now. */
const assertListingAllowed = async (practiceId: string) => {
  const active = await Practices.exists({
    _id: practiceId,
    status: PRACTICE_STATUS.ACTIVE,
  });
  if (!active)
    throw createHttpError(422, LISTING_REFUSED_MESSAGE, {
      fields: [
        {
          type: "field",
          location: "body",
          path: "isListed",
          value: true,
          msg: LISTING_REFUSED_MESSAGE,
        },
      ],
    });
};

/**
 * The update for the fields that were sent (validated and normalised by the
 * validators): "" clears `title` or `bio`, a field not sent is left alone.
 */
const toUpdate = (fields: Partial<DoctorProfileMineBody>) => {
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, ""> = {};
  if (typeof fields.displayName === "string") $set.displayName = fields.displayName;
  for (const key of ["title", "bio"] as const) {
    const value = fields[key];
    if (typeof value !== "string") continue;
    if (value) $set[key] = value;
    else $unset[key] = "";
  }
  for (const key of ["specialities", "languages"] as const)
    if (Array.isArray(fields[key])) $set[key] = fields[key];
  if (typeof fields.isListed === "boolean") $set.isListed = fields.isListed;
  return { $set, $unset };
};

/**
 * Creates or updates the caller's profile. Only the whitelisted fields of
 * `body` are written; the account and practice come from the token; the
 * slug is chosen once, at creation, and never changes. Answers whether the
 * profile was created, and the profile.
 *
 * Two first saves at the same time: the unique index on userId lets one
 * insert win; the other turns into an update of that profile (no duplicate,
 * no 500).
 */
export const saveMyProfile = async (
  owner: ProfileOwner,
  body: DoctorProfileMineBody
): Promise<{ created: boolean; profile: LeanDoctorProfileDocument }> => {
  assertPracticeId(owner.practiceId);
  const fields = pick(body, WRITABLE_PROFILE_FIELDS);
  if (fields.isListed === true) await assertListingAllowed(owner.practiceId);
  const { $set, $unset } = toUpdate(fields);

  const update = async () =>
    DoctorProfiles.findOneAndUpdate(
      { userId: owner.userId },
      {
        // The practice follows the token, as the rest of the account does.
        $set: { ...$set, practiceId: owner.practiceId },
        ...(Object.keys($unset).length > 0 && { $unset }),
      },
      { returnDocument: "after", runValidators: true }
    ).lean();

  const existing = await update();
  if (existing) return { created: false, profile: existing };

  for (let retry = 0; ; retry++) {
    const slug = await freeDoctorSlug(String(fields.displayName));
    try {
      const created = await DoctorProfiles.create({
        userId: owner.userId,
        practiceId: owner.practiceId,
        slug,
        ...$set,
      });
      return { created: true, profile: created.toObject() as LeanDoctorProfileDocument };
    } catch (error) {
      if (isDuplicateKey(error, "userId")) {
        // A concurrent first save won: this one updates its profile.
        const profile = await update();
        if (profile) return { created: false, profile };
      }
      if (!isDuplicateKey(error, "slug") || retry >= SLUG_RETRIES) throw error;
    }
  }
};

/** GET /public/doctors: listed doctors of ACTIVE practices, one page. */
export const searchPublicDoctors = async (
  filters: PublicDoctorsFilters,
  page: number,
  limit: number
): Promise<PublicDoctorsPage> => {
  const [result] = await DoctorProfiles.aggregate<PublicDoctorsPage>(
    publicDoctorsPipeline(filters, page, limit)
  ).collation(PUBLIC_DOCTORS_COLLATION);
  return result ?? emptyPage(page);
};

/**
 * GET /public/doctors-by-id: the visible doctors among `doctorIds` (already
 * validated, lower-case, unique), in the order asked; the others are left out.
 */
export const getPublicDoctorsById = async (doctorIds: string[]): Promise<PublicDoctor[]> => {
  const found = await DoctorProfiles.aggregate<PublicDoctor>(
    publicDoctorsByIdPipeline(doctorIds)
  );
  const byId = new Map(found.map((doctor) => [doctor.doctorId, doctor]));
  return doctorIds.flatMap((id) => {
    const doctor = byId.get(id);
    return doctor ? [doctor] : [];
  });
};

/**
 * GET /public/doctors/:slug: the doctor when it is visible. Not listed, a
 * suspended practice, a malformed or unknown slug: the same 404.
 */
export const getPublicDoctor = async (slug: string): Promise<PublicDoctor> => {
  if (typeof slug !== "string" || slug.length > 80 || !SLUG_PATTERN.test(slug))
    throw createHttpError(404, DOCTOR_NOT_FOUND_MESSAGE);
  const [doctor] = await DoctorProfiles.aggregate<PublicDoctor>(
    publicDoctorPipeline(slug)
  );
  if (!doctor) throw createHttpError(404, DOCTOR_NOT_FOUND_MESSAGE);
  return doctor;
};
