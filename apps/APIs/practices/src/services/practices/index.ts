import { pick } from "@nizar-repo/custom-router/pick";
import {
  IPracticeAddress,
  PRACTICE_STATUS,
  PracticeMineUpdateBody,
} from "@nizar-repo/practices-types";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import { isPracticeId } from "@nizar-repo/shared-types/practices";
import createHttpError from "http-errors";
import DoctorProfiles from "models/doctorProfiles";
import Practices from "models/practices";
import { isValidObjectId } from "mongoose";
import { setBookingSuspension } from "services/medicalHistoriesApi";

import logger from "helpers/logger";
import { firstFreeSlug, slugify } from "helpers/slug";

/** The fields a member may write on its own practice. */
export const WRITABLE_PRACTICE_FIELDS = ["name", "address", "phoneNumber"] as const;

/** The parts of an address a member may write. */
export const ADDRESS_FIELDS = ["street", "postalCode", "city", "country"] as const;

/** How often a create retries when another create took the same slug meanwhile. */
const SLUG_RETRIES = 5;

const notFound = () => createHttpError(404, "Practice not found");

type DuplicateKeyError = { code?: number; keyPattern?: Record<string, unknown> };
const isDuplicateKey = (error: unknown, field: string) =>
  (error as DuplicateKeyError)?.code === 11000 &&
  !!(error as DuplicateKeyError).keyPattern?.[field];

/** The first free slug for `name`: its base slug, or base-2, base-3... */
const freeSlug = (name: string) =>
  firstFreeSlug(slugify(name), async (pattern) =>
    (await Practices.find({ slug: { $regex: pattern } }, { slug: 1 }).lean()).map(
      ({ slug }) => slug
    )
  );

export type NewPractice = {
  name: string;
  address?: IPracticeAddress;
  phoneNumber?: string;
  status?: PRACTICE_STATUS;
};

/**
 * Creates a practice with a slug derived from its name: the base slug, or
 * the first free numbered one (`smile`, `smile-2`, ...). A slug taken by a
 * concurrent create in the meantime is retried. With `_id`, the practice gets
 * that id; a duplicate id is not retried (the caller decides).
 */
export const createPractice = async (
  practice: NewPractice,
  { _id }: { _id?: string } = {}
) => {
  for (let retry = 0; ; retry++) {
    const slug = await freeSlug(practice.name);
    try {
      return await Practices.create({
        ...(_id && { _id }),
        name: practice.name,
        slug,
        ...(practice.address && { address: practice.address }),
        ...(practice.phoneNumber && { phoneNumber: practice.phoneNumber }),
        status: practice.status ?? PRACTICE_STATUS.ACTIVE,
      });
    } catch (error) {
      if (!isDuplicateKey(error, "slug") || retry >= SLUG_RETRIES) throw error;
    }
  }
};

/** The caller's practice: the id comes from the token only. */
export const getMyPractice = async (practiceId: string | undefined) => {
  if (!isPracticeId(practiceId)) throw notFound();
  const practice = await Practices.findById(practiceId).lean();
  if (!practice) throw notFound();
  return practice;
};

/**
 * Writes name, address parts and phone number of the caller's practice. An
 * empty phone number or address part is removed. Nothing else in `body` is
 * written (not the slug, the status or an id); the slug stays as it is when
 * the name changes.
 */
export const updateMyPractice = async (
  practiceId: string | undefined,
  body: PracticeMineUpdateBody
) => {
  if (!isPracticeId(practiceId)) throw notFound();
  const fields = pick(body, WRITABLE_PRACTICE_FIELDS);
  const $set: Record<string, string> = {};
  const $unset: Record<string, ""> = {};

  if (typeof fields.name === "string") $set.name = fields.name;
  if (typeof fields.phoneNumber === "string") {
    if (fields.phoneNumber) $set.phoneNumber = fields.phoneNumber;
    else $unset.phoneNumber = "";
  }
  if (fields.address && typeof fields.address === "object") {
    const address = pick(fields.address, ADDRESS_FIELDS);
    for (const part of ADDRESS_FIELDS) {
      const value = address[part];
      if (typeof value !== "string") continue;
      if (value) $set[`address.${part}`] = value;
      else $unset[`address.${part}`] = "";
    }
  }

  const update = {
    ...(Object.keys($set).length > 0 && { $set }),
    ...(Object.keys($unset).length > 0 && { $unset }),
  };
  const practice = await Practices.findOneAndUpdate({ _id: practiceId }, update, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!practice) throw notFound();
};

export const getPractices = async (query: PaginationQuery) =>
  Practices.findPaginated(query);

export const getPracticeById = async (id: string) => {
  if (!isValidObjectId(id)) throw notFound();
  const practice = await Practices.findById(id).lean();
  if (!practice) throw notFound();
  return practice;
};

/** What a booking email may show of a practice: two names, nothing else. */
export type PracticeEmailDetails = { practiceName: string | null; doctorName: string | null };

/**
 * GET /practices/:id/email-details (the medical-histories API's service
 * route): the practice's name, and the name of the doctor `doctorId` as its
 * public profile shows it ("Dr. Amira Ben Salah": the title, when the doctor
 * set one, then the display name), only when that profile belongs to this
 * practice. 404 for an unknown practice. Nothing else of either is answered.
 */
export const getEmailDetails = async (
  practiceId: string,
  doctorId?: string
): Promise<PracticeEmailDetails> => {
  if (!isValidObjectId(practiceId)) throw notFound();
  const practice = await Practices.findById(practiceId, { name: 1 }).lean();
  if (!practice) throw notFound();
  const profile = doctorId
    ? await DoctorProfiles.findOne(
        { userId: doctorId, practiceId },
        { displayName: 1, title: 1 }
      ).lean()
    : null;
  const displayName = profile?.displayName?.trim();
  const title = profile?.title?.trim();
  return {
    practiceName: practice.name?.trim() || null,
    doctorName: displayName ? (title ? `${title} ${displayName}` : displayName) : null,
  };
};

export const BOOKING_NOT_UPDATED_MESSAGE =
  "The practice status was changed, but online booking could not be updated; retry";

/**
 * Sets the status, then tells the medical-histories API, which switches the
 * practice's public booking off (SUSPENDED) or back on (ACTIVE):
 *
 * 1. One write sets `status`, `statusChangedAt` (now) and
 *    `onlineBookingSynced: false`. The status change stands from here on,
 *    whatever happens next.
 * 2. The call (setBookingSuspension) with the status and `statusChangedAt`.
 *    The other API applies a change only when it is not older than the one
 *    it has, so calls arriving out of order end with the latest change.
 *    A failure (network, timeout, any non-200 answer) is a 502
 *    BOOKING_NOT_UPDATED_MESSAGE; the practice keeps `onlineBookingSynced:
 *    false`. Repeating the same status change repeats both steps.
 * 3. `onlineBookingSynced: true`, only while `statusChangedAt` is still the
 *    one sent (a newer change keeps its own state).
 */
export const updatePracticeStatus = async (
  id: string,
  status: PRACTICE_STATUS
) => {
  const changedAt = new Date();
  const practice = await Practices.findOneAndUpdate(
    { _id: id },
    { $set: { status, statusChangedAt: changedAt, onlineBookingSynced: false } },
    { returnDocument: "after", runValidators: true }
  );
  if (!practice) throw notFound();
  try {
    await setBookingSuspension(
      practice._id.toString(),
      status === PRACTICE_STATUS.SUSPENDED,
      changedAt
    );
  } catch (error) {
    logger.error(error);
    throw createHttpError(502, BOOKING_NOT_UPDATED_MESSAGE);
  }
  await Practices.updateOne(
    { _id: practice._id, statusChangedAt: changedAt },
    { $set: { onlineBookingSynced: true } }
  );
};
