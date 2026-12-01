import { EmailRouteTypes } from "@nizar-repo/notifications-sdk/contract";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as emailsServices from "services/emails";
import { findTemplate, TemplateData } from "templates/registry";

type Locals = { token: TokenPayloadType };
type Route = EmailRouteTypes["/emails"]["POST"];

/** `service:<name>` of the verified service token (requireService ran before). */
const callerService = (locals: Locals) => locals.token.userId.slice("service:".length);

export const queueEmail = async (
  req: Request<unknown, unknown, Route["body"], unknown>,
  res: Response<Route["response"], Locals>
) => {
  const { template, to, data, idempotencyKey, notAfter } = req.body;
  // Only the fields the template lists (the validator refused any other).
  const fields = Object.keys(findTemplate(template)!.dataSchema);
  const storedData: TemplateData = {};
  for (const field of fields) if (field in data) storedData[field] = data[field];

  const { email, created } = await emailsServices.queueEmail({
    template,
    userId: to.userId.toLowerCase(),
    data: storedData,
    idempotencyKey,
    ...(notAfter && { notAfter: new Date(notAfter) }),
    requestedBy: callerService(res.locals),
  });
  res.status(created ? 201 : 200).send(email);
};
