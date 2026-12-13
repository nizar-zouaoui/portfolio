import { apiErrorText, isDuplicateKeys } from "./actErrors";

/**
 * The toast after a failed save of an act, or none: a taken name is shown
 * under the name field only (proposal), and field errors under their fields.
 */
export const saveFailedToast = (error: unknown) =>
  isDuplicateKeys(error)
    ? null
    : {
        type: "error" as const,
        message: "The act could not be saved",
        text: apiErrorText(error),
      };
