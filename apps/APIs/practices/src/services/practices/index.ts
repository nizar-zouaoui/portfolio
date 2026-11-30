import { pick } from "@nizar-repo/custom-router/pick";
import {
  IPracticeAddress,
  PRACTICE_STATUS,
  PracticeMineUpdateBody,
} from "@nizar-repo/practices-types";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import { isPracticeId } from "@nizar-repo/shared-types/practices";
import createHttpError from "http-errors";
import Practices from "models/practices";
import { isValidObjectId } from "mongoose";

import { slugCandidate, slugify } from "helpers/slug";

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
const freeSlug = async (name: string) => {
  // Letters, digits and hyphens only: nothing to escape in the pattern.
  const base = slugify(name);
  const taken = new Set(
    (
      await Practices.find(
        { slug: { $regex: `^${base}(-[0-9]+)?$` } },
        { slug: 1 }
      ).lean()
    ).map(({ slug }) => slug)
  );
  let attempt = 1;
  while (taken.has(slugCandidate(base, attempt))) attempt++;
  return slugCandidate(base, attempt);
};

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

export const updatePracticeStatus = async (
  id: string,
  status: PRACTICE_STATUS
) => {
  const practice = await Practices.findOneAndUpdate(
    { _id: id },
    { $set: { status } },
    { returnDocument: "after", runValidators: true }
  );
  if (!practice) throw notFound();
};
