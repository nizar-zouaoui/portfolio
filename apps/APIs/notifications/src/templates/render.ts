import { APP_NAME } from "@nizar-repo/shared-types/brand";

import { layoutHtml, layoutText } from "./layout";
import {
  DEFAULT_LANGUAGE,
  EmailLanguage,
  EmailTemplate,
  RenderContext,
  TemplateData,
} from "./registry";
import { headerText } from "./safeText";

/** The longest subject an email gets (longer ones are cut). */
export const SUBJECT_MAX_LENGTH = 200;

export type RenderedEmail = { subject: string; text: string; html: string };

/**
 * The link builder of the render context: `path` must start with a single
 * "/", so the link always stays on `baseUrl`.
 */
export const linkBuilder =
  (baseUrl: string) =>
  (path: string, query: Record<string, string> = {}): string => {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
      throw new Error("An email link is a path on the site, starting with one /");
    const base = new URL(baseUrl);
    const url = new URL(`.${path}`, base);
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
    return url.href;
  };

export const renderContext = (linksBaseUrl: string): RenderContext => ({
  appName: APP_NAME,
  link: linkBuilder(linksBaseUrl),
});

/** Builds an email from its template and data, inside the shared layout. */
export const renderEmail = <Data extends TemplateData>(
  template: EmailTemplate<Data>,
  data: Data,
  context: RenderContext,
  language: EmailLanguage = DEFAULT_LANGUAGE
): RenderedEmail => {
  const texts = template.texts[language];
  const subject = headerText(texts.subject(data, context), SUBJECT_MAX_LENGTH);
  if (!subject) throw new Error(`The template ${template.name} made an empty subject`);
  return {
    subject,
    text: layoutText({ body: texts.text(data, context) }, context),
    html: layoutHtml({ subject, body: texts.html(data, context) }, context),
  };
};
