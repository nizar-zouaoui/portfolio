/**
 * Start-up migration to case-insensitive account emails (helpers/email.ts):
 * lower-cases (and trims) the stored email of every user and auth that is
 * not normalised yet. Idempotent: a second run finds nothing left to change.
 *
 * Collisions: when lower-casing would give two different accounts the same
 * email (`Ann@x.com` and `ann@x.com`, or `Ann@x.com` and `ANN@x.com`),
 * neither is changed and one warning per collision names the ids involved.
 * Nothing is merged and no account takes another's address. Such an
 * account keeps logging in with its exact stored spelling (see
 * `findClassicAuth` in services/auth); the account whose email is already
 * lower-case also answers to every other spelling, and an administrator
 * resolves the collision by changing one of the emails.
 *
 * An account is migrated as a whole: when a user or one of its auths
 * collides, neither the user nor its auths are changed, so a user's email and
 * its login email never disagree because of the migration.
 *
 * The raw collections are used on purpose: the schemas lower-case every
 * Mongoose filter on `email`, which would hide the mixed-case values.
 */
import Auth from "models/auth";
import User from "models/users";
import { Types } from "mongoose";

import { normaliseEmail } from "helpers/email";
import logger from "helpers/logger";

/** What the migration reads of a user or an auth (auths also carry `userId`). */
type Stored = { _id: Types.ObjectId; email: string; userId?: string };

/**
 * A model's collection in the raw driver, typed with what the migration reads
 * of it. It is the model's own collection object (the connection keeps one
 * per name).
 */
const rawCollection = ({ db, collection }: Pick<typeof User, "db" | "collection">) =>
  db.collection<Stored>(collection.collectionName);

type RawCollection = ReturnType<typeof rawCollection>;

export interface EmailCollision {
  collection: "users" | "auths";
  /** Every document that has, or would get, the same lower-cased email. */
  ids: string[];
}

export interface EmailMigrationResult {
  users: number;
  auths: number;
  collisions: EmailCollision[];
}

/**
 * Candidates: a character outside lower-case letters, digits and the usual
 * email punctuation (an upper-case letter, a space, a non-ASCII letter). The
 * exact test is done in code, with the same rule as everywhere else.
 */
const MAYBE_NOT_NORMALISED = /[^a-z0-9@._+-]/;

const findUnnormalised = async (collection: RawCollection) =>
  (
    await collection
      .find(
        { email: { $type: "string", $regex: MAYBE_NOT_NORMALISED } },
        { projection: { email: 1, userId: 1 } }
      )
      .toArray()
  ).filter(({ email }) => normaliseEmail(email) !== email);

/** Groups the unnormalised documents by target email and finds the collisions. */
const plan = async (
  collection: RawCollection,
  name: EmailCollision["collection"]
) => {
  const byTarget = new Map<string, Stored[]>();
  for (const document of await findUnnormalised(collection)) {
    const target = normaliseEmail(document.email);
    byTarget.set(target, [...(byTarget.get(target) ?? []), document]);
  }
  const changes: { document: Stored; target: string }[] = [];
  const collisions: (EmailCollision & { documents: Stored[] })[] = [];
  for (const [target, documents] of byTarget) {
    const holders = await collection
      .find<Pick<Stored, "_id">>({ email: target }, { projection: { _id: 1 } })
      .toArray();
    if (documents.length > 1 || holders.length > 0)
      collisions.push({
        collection: name,
        ids: [...documents, ...holders].map(({ _id }) => String(_id)),
        documents,
      });
    else changes.push({ document: documents[0], target });
  }
  return { changes, collisions };
};

export const migrateAccountEmails = async (): Promise<EmailMigrationResult> => {
  const users = await plan(rawCollection(User), "users");
  const auths = await plan(rawCollection(Auth), "auths");

  // Accounts that stay as they are: the user of a colliding user or auth.
  const frozenUserIds = new Set<string>([
    ...users.collisions.flatMap(({ documents }) =>
      documents.map(({ _id }) => String(_id))
    ),
    ...auths.collisions.flatMap(({ documents }) =>
      documents.map(({ userId }) => String(userId))
    ),
  ]);

  const collisions: EmailCollision[] = [...users.collisions, ...auths.collisions].map(
    ({ collection, ids }) => ({ collection, ids })
  );
  for (const { collection, ids } of collisions)
    logger.warn(
      `Account email migration: ${collection} ${ids.join(", ")} would share one email once lower-cased; left unchanged. Change one of the emails to resolve it.`
    );

  const apply = async (
    collection: RawCollection,
    name: EmailCollision["collection"],
    changes: { document: Stored; target: string }[],
    accountOf: (document: Stored) => string
  ) => {
    let changed = 0;
    for (const { document, target } of changes) {
      if (frozenUserIds.has(accountOf(document))) continue;
      try {
        // Filtered on the old value: a concurrent change wins.
        const { modifiedCount } = await collection.updateOne(
          { _id: document._id, email: document.email },
          { $set: { email: target } }
        );
        changed += modifiedCount;
      } catch (error) {
        // The target was taken in the meantime: a collision after all.
        if ((error as { code?: number }).code !== 11000) throw error;
        logger.warn(
          `Account email migration: ${name} ${String(document._id)} collides with an account created meanwhile; left unchanged.`
        );
      }
    }
    return changed;
  };

  const result: EmailMigrationResult = {
    users: await apply(rawCollection(User), "users", users.changes, ({ _id }) =>
      String(_id)
    ),
    auths: await apply(rawCollection(Auth), "auths", auths.changes, ({ userId }) =>
      String(userId)
    ),
    collisions,
  };
  if (result.users || result.auths)
    logger.info(
      `Account email migration: lower-cased ${result.users} user and ${result.auths} auth emails`
    );
  return result;
};
