import createHttpError from "http-errors";

/** MongoDB's duplicate key error code. */
export const DUPLICATE_KEY_ERROR_CODE = 11000;

interface DuplicateKeyErrorLike {
  code?: unknown;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
  writeErrors?: unknown;
}

const duplicateFieldMessage = (field: string) =>
  `Please provide another value for ${field}, because it's already in use and it's a unique prop!`;

/** One field entry in the shape express-validator uses for request errors. */
export const duplicateField = (field: string, value: unknown) => ({
  type: "field" as const,
  value,
  msg: duplicateFieldMessage(field),
  path: field,
  location: "body" as const,
});

export const getDuplicateFieldsError = (
  duplicateFields: string[],
  error: { keyValue?: Record<string, unknown> }
) =>
  createHttpError(400, {
    message: "Duplicate keys",
    fields: duplicateFields.map((field) =>
      duplicateField(field, error.keyValue?.[field])
    ),
  });

/**
 * Duck-typed on purpose: `instanceof mongo.MongoServerError` is false when
 * the error comes from another installed copy of the driver.
 */
const isDuplicateKeyError = (error: unknown): error is DuplicateKeyErrorLike =>
  typeof error === "object" &&
  error !== null &&
  (error as DuplicateKeyErrorLike).code === DUPLICATE_KEY_ERROR_CODE;

/**
 * Turns a MongoDB duplicate key error (single write or bulk write) into a 400
 * naming the duplicated fields; returns any other error unchanged.
 * `hiddenFields` are left out of the answer: fields of a unique index that
 * the request did not write (for example the caller's own `practiceId`).
 */
export const handleDuplicateFieldsError = (
  error: unknown,
  { hiddenFields = [] }: { hiddenFields?: readonly string[] } = {}
): unknown => {
  if (!isDuplicateKeyError(error)) return error;

  // A bulk write (insertMany) error: the offending element is not a field.
  if (error.writeErrors) {
    return createHttpError(400, {
      message: "Duplicate keys, one or more elements are duplicated",
    });
  }

  const duplicateFields = Object.keys(error.keyPattern ?? {}).filter(
    (field) => !hiddenFields.includes(field)
  );
  if (!duplicateFields.length)
    return createHttpError(400, { message: "Duplicate keys" });
  return getDuplicateFieldsError(duplicateFields, error);
};
