import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import {
  paginationStages,
  sortStage,
} from "@nizar-repo/shared-types/pagination";
import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";
import { escapeRegex } from "@nizar-repo/shared-types/validation";
import { PipelineStage } from "mongoose";

/**
 * The only keys of a doctor in a public answer, and of its practice. Every
 * public answer is built by the explicit projection below from these lists;
 * nothing is removed afterwards.
 */
export const PUBLIC_DOCTOR_KEYS = [
  "doctorId",
  "slug",
  "displayName",
  "title",
  "specialities",
  "languages",
  "bio",
  "practice",
] as const;
export const PUBLIC_PRACTICE_KEYS = [
  "name",
  "slug",
  "city",
  "street",
  "postalCode",
  "country",
  "phoneNumber",
] as const;

/** Case-insensitive sort and comparison of display names. */
export const PUBLIC_DOCTORS_COLLATION = { locale: "en", strength: 2 } as const;

/** Validated filters of GET /public/doctors (already trimmed, "" dropped). */
export type PublicDoctorsFilters = {
  city?: string;
  q?: string;
  speciality?: string;
};

const contains = (text: string) => ({ $regex: escapeRegex(text), $options: "i" });
const whole = (text: string) => ({
  $regex: `^${escapeRegex(text)}$`,
  $options: "i",
});

/**
 * The visibility rule, decided at read time: the profile is listed, and its
 * practice exists and is ACTIVE right now (looked up on every request, so a
 * suspension hides the practice's doctors at once). Only the practice fields
 * the public may see are brought in.
 */
const visibleStages = (profileMatch: Record<string, unknown>): PipelineStage[] => [
  { $match: { ...profileMatch, isListed: true } },
  {
    $lookup: {
      from: "practices",
      let: { practiceId: "$practiceId" },
      pipeline: [
        {
          $match: {
            $expr: {
              $eq: [
                "$_id",
                {
                  // practiceId is stored as text; a malformed one matches nothing.
                  $convert: {
                    input: "$$practiceId",
                    to: "objectId",
                    onError: null,
                    onNull: null,
                  },
                },
              ],
            },
            status: PRACTICE_STATUS.ACTIVE,
          },
        },
        {
          $project: {
            _id: 0,
            name: 1,
            slug: 1,
            address: 1,
            phoneNumber: 1,
          },
        },
      ],
      as: "practice",
    },
  },
  // No ACTIVE practice: the profile is dropped here.
  { $unwind: "$practice" },
];

/**
 * The public shape, as an explicit allow-list. A field the document lacks is
 * left out of the answer (never null).
 */
const publicProjection: PipelineStage = {
  $project: {
    _id: 0,
    // The doctor's account id: the key of its working hours and free slots
    // in the medical-histories API (build step 5a). Nothing else of the
    // account is public.
    doctorId: "$userId",
    slug: 1,
    displayName: 1,
    title: 1,
    specialities: 1,
    languages: 1,
    bio: 1,
    practice: {
      name: "$practice.name",
      slug: "$practice.slug",
      city: "$practice.address.city",
      street: "$practice.address.street",
      postalCode: "$practice.address.postalCode",
      country: "$practice.address.country",
      phoneNumber: "$practice.phoneNumber",
    },
  },
};

/**
 * GET /public/doctors: visible profiles matching every given filter, sorted
 * by display name (then id, so pages never overlap), one page plus counts.
 * - `city`: substring of the practice's city;
 * - `q`: substring of the display name, of a speciality or of the practice's name;
 * - `speciality`: one whole speciality.
 * All case-insensitive and literal (regular expression characters escaped).
 */
export const publicDoctorsPipeline = (
  filters: PublicDoctorsFilters,
  page: number,
  limit: number
): PipelineStage[] => {
  const { city, q, speciality } = filters;
  const after: Record<string, unknown>[] = [];
  if (city) after.push({ "practice.address.city": contains(city) });
  if (q)
    after.push({
      $or: [
        { displayName: contains(q) },
        { specialities: contains(q) },
        { "practice.name": contains(q) },
      ],
    });

  return [
    ...visibleStages(speciality ? { specialities: whole(speciality) } : {}),
    ...(after.length > 0 ? [{ $match: { $and: after } }] : []),
    sortStage("displayName", SortDirection.asc) as PipelineStage,
    publicProjection,
    ...(paginationStages(page, limit) as PipelineStage[]),
  ];
};

/** At most this many ids in one GET /public/doctors-by-id. */
export const DOCTORS_BY_ID_MAX = 20;

/**
 * GET /public/doctors-by-id: the visible profiles among these doctor
 * (account) ids, in the public shape; the others are simply absent.
 */
export const publicDoctorsByIdPipeline = (doctorIds: string[]): PipelineStage[] => [
  ...visibleStages({ userId: { $in: doctorIds } }),
  publicProjection,
  { $limit: DOCTORS_BY_ID_MAX },
];

/** GET /public/doctors/:slug: the one visible profile with this slug. */
export const publicDoctorPipeline = (slug: string): PipelineStage[] => [
  ...visibleStages({ slug }),
  publicProjection,
  { $limit: 1 },
];
