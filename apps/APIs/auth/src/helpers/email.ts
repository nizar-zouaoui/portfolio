/**
 * Account emails (users and auths, not patient contact emails) are
 * case-insensitive: they are stored, compared and looked up trimmed and
 * lower-cased. This is the one place that rule lives; the Mongoose schemas of
 * users and auths apply the same rule (`trim`, `lowercase`) to every write.
 */
import Auth from "models/auth";
import User from "models/users";

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches the email whatever its case (also unmigrated mixed-case values). */
export const sameEmailIgnoringCase = (email: string) =>
  new RegExp(`^${escapeRegex(normaliseEmail(email))}$`, "i");

/**
 * True when a user or an auth already has this email in any capitalisation,
 * apart from `exceptUserId`'s own user and auths. Case-insensitive so that an
 * account whose mixed-case email could not be migrated (see
 * helpers/seed/migrateAccountEmails.ts) still blocks its address.
 *
 * The case-insensitive match cannot use the unique email indexes, so it scans
 * users and auths; both are small (one per account) and the only public
 * caller, sign-up, is rate limited.
 */
export const isAccountEmailTaken = async (
  email: string,
  { exceptUserId }: { exceptUserId?: string } = {}
) => {
  const matches = sameEmailIgnoringCase(email);
  const [user, auth] = await Promise.all([
    User.exists(
      exceptUserId
        ? { email: matches, _id: { $ne: exceptUserId } }
        : { email: matches }
    ),
    Auth.exists(
      exceptUserId
        ? { email: matches, userId: { $ne: exceptUserId } }
        : { email: matches }
    ),
  ]);
  return Boolean(user || auth);
};
