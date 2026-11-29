/**
 * Unique test data. Patient names may contain only letters, spaces,
 * apostrophes and hyphens (API rule), so the unique part is made of letters.
 */
import { randomInt } from "node:crypto";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** A capitalised word of random letters, for example "Qmzkt". */
export const uniqueWord = (length = 7) => {
  let word = "";
  for (let i = 0; i < length; i++) word += LETTERS[randomInt(LETTERS.length)];
  return word[0].toUpperCase() + word.slice(1);
};

/** Letters and digits, for emails and usernames. */
export const uniqueId = () => `${Date.now().toString(36)}${randomInt(36 ** 4).toString(36)}`;

/** A valid Tunisian mobile number without the +216 prefix (2X XXX XXX). */
export const tunisianPhone = () => `2${String(randomInt(10_000_000)).padStart(7, "0")}`;

/** Meets the sign-up form's rules: upper and lower case, a digit and a symbol. */
export const accountPassword = () => `Test-Only-${uniqueWord(5)}-9!`;

export const newAccount = (label: string) => {
  const id = uniqueId();
  return {
    email: `${label}-${id}@example.test`,
    username: `${label}-${id}`.slice(0, 30),
    password: accountPassword(),
  };
};

export type Account = ReturnType<typeof newAccount>;
