/**
 * The production templates, registered once when this module is first
 * imported (src/app.ts does it, so the queue route and the worker know
 * them). Each template keeps its texts in its own file, per language.
 */
import { emailChangeConfirmation } from "./emailChangeConfirmation";
import { emailChangeRequested } from "./emailChangeRequested";
import { emailConfirmation } from "./emailConfirmation";
import { passwordChanged } from "./passwordChanged";
import { passwordReset } from "./passwordReset";
import { EmailTemplate, findTemplate, registerTemplate, TemplateData } from "../registry";

export { emailChangeConfirmation, emailChangeRequested, emailConfirmation, passwordChanged, passwordReset };

export const PRODUCTION_TEMPLATES = [
  emailConfirmation,
  emailChangeConfirmation,
  emailChangeRequested,
  passwordReset,
  passwordChanged,
] as unknown as EmailTemplate<TemplateData>[];

for (const template of PRODUCTION_TEMPLATES)
  if (!findTemplate(template.name)) registerTemplate(template);
