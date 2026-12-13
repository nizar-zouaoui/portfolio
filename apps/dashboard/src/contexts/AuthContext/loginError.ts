import { apiErrorFields, apiErrorMessage } from "helpers/generateApiMessage";

/** Why a visitor whose session ended is back on the sign-in. */
export const SESSION_ENDED_MESSAGE = "Your session has ended. Please sign in again.";

/** When the server said nothing usable about a refused login. */
export const LOGIN_FAILED_MESSAGE = "The login did not work";

/** The server's field checks, in the words of the sign-in form. */
const FIELD_WORDS: Record<string, string> = {
  "Invalid email": "Enter a valid email address",
};

/**
 * The sign-in form's message line for a refused login: the server's
 * message ("Invalid email or password", "Too many attempts. Try again in 15
 * minutes.", "The session could not be started. Please try again."), its
 * field checks in plain words, or "The login did not work".
 */
export const loginErrorText = (error: unknown): string => {
  const fields = apiErrorFields(error);
  if (fields.length) return fields.map(({ msg }) => FIELD_WORDS[msg] ?? msg).join(" ");
  return apiErrorMessage(error) ?? LOGIN_FAILED_MESSAGE;
};
