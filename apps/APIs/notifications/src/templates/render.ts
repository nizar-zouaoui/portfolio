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

const LINK_REFUSED = "An email link is a path on the site, starting with one /";

/** `name=value` pairs joined by `&`, every name and value percent-encoded. */
const encodePairs = (pairs: Record<string, string>) =>
  Object.entries(pairs)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join("&");

/**
 * The link builder of the render context. `path` must start with a single
 * "/" and hold no query, fragment, backslash or dot segment, and the result
 * must still be under `baseUrl`, so a link never leaves the site. `query`
 * becomes the query string; `fragment` the part after "#", which browsers
 * never send to a server or in a Referer header (for one-time tokens).
 * Names and values are percent-encoded in both.
 */
export const linkBuilder =
  (baseUrl: string): RenderContext["link"] =>
  (path, { query = {}, fragment } = {}) => {
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      /[\\?#]/.test(path) ||
      path.split("/").some((segment) => segment === "." || segment === "..")
    )
      throw new Error(LINK_REFUSED);
    const base = new URL(baseUrl);
    const url = new URL(`.${path}`, base);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname))
      throw new Error(LINK_REFUSED);
    url.search = encodePairs(query);
    if (fragment && Object.keys(fragment).length > 0) url.hash = encodePairs(fragment);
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
