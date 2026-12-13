/**
 * Plain words for a failed call of the Acts, Online bookings and Calendar
 * pages: the API's own sentence when it sent one, otherwise what to do.
 * (`helpers/generateApiMessage` renders a node with the field list; a toast
 * line or a field error needs one plain sentence.)
 */

/** The second line of a failure toast when the API gave no sentence. */
export const TRY_AGAIN_LATER = "Please try again in a moment.";

/** The API's message of a failed call, if it sent one. */
export const apiMessageOf = (error: unknown): string | undefined => {
  const data = (error as { response?: { data?: { message?: unknown } } } | null)
    ?.response?.data;
  return typeof data?.message === "string" && data.message.trim()
    ? data.message
    : undefined;
};

/** The API's sentence, or "Please try again in a moment.". */
export const apiErrorText = (error: unknown) =>
  apiMessageOf(error) ?? TRY_AGAIN_LATER;

/** The API's technical answer for a name that is taken (400 "Duplicate keys"). */
export const isDuplicateKeys = (error: unknown) => {
  const response = (
    error as { response?: { status?: unknown; data?: { message?: unknown } } } | null
  )?.response;
  return response?.status === 400 && response.data?.message === "Duplicate keys";
};

/** The plain sentence under the name field (proposal: no "Duplicate keys"). */
export const DUPLICATE_ACT_NAME =
  "An act with this name already exists. Choose another name.";
