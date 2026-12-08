/**
 * The email templates the service can send, by name. A service queues an
 * email by naming a template and giving its data; the data is checked
 * against that template's schema when it is queued (validators/emails), and
 * the email is built from the template when it is sent (templates/render).
 *
 * The production templates are registered by templates/production (imported
 * by src/app.ts); tests register their own.
 *
 * Who may be mailed (criterion C57): every template declares the address it
 * goes to (`recipient`), enforced by the worker right before the send:
 * - "confirmed" (the default): the account's address, only once it is
 *   confirmed; otherwise the email is skipped (ADDRESS_NOT_CONFIRMED);
 * - "any": the account's address, confirmed or not. Only for the emails
 *   whose purpose is to confirm that address, or that must reach it for a
 *   reason the template states in `recipientReason` (required with "any");
 * - "pending": the account's pending new address (`pendingEmail`), the one
 *   the email confirms; skipped when there is none (NO_PENDING_ADDRESS).
 *
 * Who may queue it: every template declares the services whose tokens may
 * queue it (`callers`, required, so a new template cannot forget it). POST
 * /emails answers a service that is not listed exactly as it answers an
 * unknown template.
 */
import {
  EMAIL_CALLER_SERVICES,
  type EmailCallerService,
  type TemplateData,
  type TemplateValue,
} from "@nizar-repo/notifications-sdk/contract";
import type { ParamSchema } from "express-validator";

import type { SafeHtml } from "./safeText";

/** The values a template's data may hold (the contract's): no nested objects. */
export type { TemplateData, TemplateValue };

/** What every template can use besides its data. */
export type RenderContext = {
  /** The product name (@nizar-repo/shared-types/brand). */
  appName: string;
  /**
   * An absolute link to a page of the site: `path` (starting with one "/")
   * on the site's address from the service's configuration (BASE_URL), with
   * `query` as its query string and `fragment` after "#" (one-time tokens go
   * there: a browser never sends the fragment to a server or in a Referer).
   * Names and values are percent-encoded. Never another site.
   */
  link: (path: string, parts?: LinkParts) => string;
};

/** The query and the fragment of a link, as name-value pairs. */
export type LinkParts = {
  query?: Record<string, string>;
  fragment?: Record<string, string>;
};

/**
 * The texts of a template in one language. `subject` and `text` are plain
 * text (the subject is made a single line when sent); `html` is the body
 * inside the shared layout, built with the `html` tag so every data value is
 * escaped.
 *
 * Written as methods on purpose: TypeScript compares a method's parameters
 * both ways, so an `EmailTemplate<Data>` of any template is an
 * `EmailTemplate` (of `TemplateData`) and the registry holds them all in one
 * map. What makes that safe is a run-time check, not the compiler: an
 * email's data is checked against its template's `dataSchema` when it is
 * queued (validators/emails), before any of these is called with it.
 */
export type TemplateTexts<Data extends TemplateData> = {
  subject(data: Data, context: RenderContext): string;
  text(data: Data, context: RenderContext): string;
  html(data: Data, context: RenderContext): SafeHtml;
};

/** The languages emails are written in. English only for now (A28). */
export type EmailLanguage = "en";
export const DEFAULT_LANGUAGE: EmailLanguage = "en";

/** Which address an email of a template goes to (see the top of this file). */
export type RecipientPolicy = "confirmed" | "any" | "pending";
export const RECIPIENT_POLICIES: readonly RecipientPolicy[] = ["confirmed", "any", "pending"];

export type EmailTemplate<Data extends TemplateData = TemplateData> = {
  /** Lower-case letters, digits and hyphens, starting with a letter. */
  name: string;
  /**
   * The services whose tokens may queue this template (at least one).
   * Required: a template that names nobody cannot be written.
   */
  callers: readonly [EmailCallerService, ...EmailCallerService[]];
  /** The address the email goes to; "confirmed" when absent. */
  recipient?: RecipientPolicy;
  /** Why the email goes to an address that may not be confirmed: required with "any". */
  recipientReason?: string;
  /**
   * The data's fields and their express-validator rules (the same schema
   * format as `checkSchema`), field names without the `data.` prefix. A
   * field not listed here is refused when the email is queued.
   */
  dataSchema: { [Field in keyof Data & string]: ParamSchema };
  /** All of the template's texts, in one place per language. */
  texts: Record<EmailLanguage, TemplateTexts<Data>>;
};

export const TEMPLATE_NAME_PATTERN = /^[a-z][a-z0-9-]{0,63}$/;

const templates = new Map<string, EmailTemplate>();

/**
 * Adds a template. Throws on a malformed or already registered name.
 * Returns a function that removes it again (for tests).
 */
export const registerTemplate = <Data extends TemplateData>(template: EmailTemplate<Data>) => {
  if (!TEMPLATE_NAME_PATTERN.test(template.name))
    throw new Error(`Invalid email template name: ${template.name}`);
  if (templates.has(template.name))
    throw new Error(`Email template already registered: ${template.name}`);
  if (
    !Array.isArray(template.callers) ||
    template.callers.length === 0 ||
    !template.callers.every((service) => EMAIL_CALLER_SERVICES.includes(service))
  )
    throw new Error(`Email template ${template.name}: callers must name at least one known service`);
  const policy = template.recipient ?? "confirmed";
  if (!RECIPIENT_POLICIES.includes(policy))
    throw new Error(`Email template ${template.name}: unknown recipient policy ${String(policy)}`);
  if (policy === "any" && !template.recipientReason?.trim())
    throw new Error(
      `Email template ${template.name} goes to unconfirmed addresses: it must state why (recipientReason)`
    );
  templates.set(template.name, template);
  return () => {
    if (templates.get(template.name) === template) templates.delete(template.name);
  };
};

/** The template registered under `name`, if any. */
export const findTemplate = (name: unknown): EmailTemplate | undefined =>
  typeof name === "string" ? templates.get(name) : undefined;

/** The template `name` when the calling service may queue it, otherwise nothing (as for an unknown name). */
export const findQueueableTemplate = (name: unknown, caller: unknown): EmailTemplate | undefined => {
  const template = findTemplate(name);
  return template && (template.callers as readonly unknown[]).includes(caller) ? template : undefined;
};

/** The recipient policy of a template ("confirmed" unless it says otherwise). */
export const recipientPolicyOf = (template: Pick<EmailTemplate, "recipient">): RecipientPolicy =>
  template.recipient ?? "confirmed";
