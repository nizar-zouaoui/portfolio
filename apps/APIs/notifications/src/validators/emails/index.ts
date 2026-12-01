import { IDEMPOTENCY_KEY_PATTERN } from "@nizar-repo/notifications-sdk/contract";
import { RequestHandler } from "express";
import { body, checkSchema, ParamSchema, ValidationChain } from "express-validator";
import { findTemplate } from "templates/registry";

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/**
 * The template's own data schema (express-validator, as `checkSchema`),
 * applied to `data.<field>`, plus a refusal of every field the template
 * does not list. Unknown templates are refused by `template` above, so this
 * only runs for a known one.
 */
const templateData: RequestHandler = async (req, _res, next) => {
  const template = findTemplate(req.body?.template);
  if (!template || !isPlainObject(req.body.data)) return next();
  const fields = Object.keys(template.dataSchema);
  const schema: Record<string, ParamSchema> = {};
  for (const field of fields) schema[`data.${field}`] = template.dataSchema[field];
  const unknownFields = Object.keys(req.body.data).filter((field) => !fields.includes(field));
  const chains = [
    ...checkSchema(schema, ["body"]),
    ...unknownFields.map((field) =>
      body(`data.${field}`).custom(() => {
        throw new Error(`The template ${template.name} has no field ${field}`);
      })
    ),
  ];
  for (const chain of chains) await chain.run(req);
  return next();
};

/** POST /emails. */
export const queueEmailValidator: (ValidationChain | RequestHandler)[] = [
  body("template", "Unknown template")
    .isString()
    .bail()
    .custom((name: string) => findTemplate(name) !== undefined),
  body("to", "to must be an object with the userId only").custom(
    (value: unknown) => isPlainObject(value) && Object.keys(value).every((key) => key === "userId")
  ),
  body("to.userId", "Invalid user id").isString().bail().isMongoId(),
  body("data", "data must be an object").custom(isPlainObject),
  body("idempotencyKey", "idempotencyKey: 1 to 200 letters, digits or . _ : -")
    .isString()
    .bail()
    .matches(IDEMPOTENCY_KEY_PATTERN),
  body("notAfter", "notAfter must be an ISO 8601 date and time")
    .optional()
    .isString()
    .bail()
    .isISO8601({ strict: true, strictSeparator: true }),
  templateData,
];
