/**
 * The one layout every email shares (docs/design/pages.md, "Emails"): the
 * ground, the header (a lettered tile and the product name), the card that
 * holds the template's rows (see parts.ts), and the footer with the site's
 * address. Tables and inline styles only; no image, no remote resource, no
 * tracking of any kind. A client that recolours the email in dark mode
 * recolours all of it together, because every cell sets its own colours.
 */
import { carried, cell, COLOR, MAX_WIDTH, styleOf, text } from "./emailTheme";
import { openTable } from "./parts";
import type { RenderContext } from "./registry";
import { html, SafeHtml } from "./safeText";

export const layoutHtml = (
  { subject, body }: { subject: string; body: SafeHtml },
  context: RenderContext
): string => {
  const site = context.link("/");
  const header = html`<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${cell(COLOR.bg, COLOR.text)}><tr><td width="32" height="32" align="center" valign="middle" ${cell(COLOR.primary, COLOR.onPrimary, "width:32px;height:32px;border-radius:8px;font-size:20px;line-height:32px;font-weight:700;text-align:center;")}>d</td><td ${cell(COLOR.bg, COLOR.text, "padding:0 0 0 10px;font-size:20px;line-height:32px;font-weight:700;letter-spacing:-0.01em;")}>${context.appName}</td></tr></table>`;
  const card = html`${openTable(COLOR.surface, `border:1px solid ${COLOR.border};border-radius:14px;`)}<tr><td class="em-card" ${carried(COLOR.text, "padding:32px;")}>${openTable(COLOR.surface)}${body}</table></td></tr></table>`;
  const footer = html`<p ${text(COLOR.bg, COLOR.textSubtle, 13, 18)}>${context.appName} &middot; <a href="${site}" ${styleOf(COLOR.bg, COLOR.textSubtle, "text-decoration:underline;")}>${site}</a></p>`;
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${subject}</title>
<style>
@media (max-width:600px){
.em-card{padding:24px !important;}
.em-title{font-size:24px !important;line-height:30px !important;}
.em-button{width:100% !important;}
.em-button a{display:block !important;}
}
</style>
</head>
<body ${styleOf(COLOR.bg, COLOR.text, "margin:0;padding:0;")}>
${openTable(COLOR.bg)}<tr><td align="center" ${cell(COLOR.bg, COLOR.text, "padding:32px 16px 40px 16px;")}>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ${cell(COLOR.bg, COLOR.text, `width:100%;max-width:${MAX_WIDTH}px;`)}>
<tr><td align="left" ${cell(COLOR.bg, COLOR.text, "padding:0 0 20px 0;")}>${header}</td></tr>
<tr><td ${cell(COLOR.bg, COLOR.text)}>${card}</td></tr>
<tr><td align="left" ${cell(COLOR.bg, COLOR.textSubtle, "padding:20px 4px 0 4px;")}>${footer}</td></tr>
</table>
</td></tr></table>
</body>
</html>
`.toString();
};

export const layoutText = ({ body }: { body: string }, context: RenderContext): string =>
  `${context.appName}\n\n${body.trim()}\n\n-- \n${context.appName} - ${context.link("/")}\n`;
