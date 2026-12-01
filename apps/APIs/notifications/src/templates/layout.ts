/**
 * The one layout every email shares: the product name on top, the
 * template's body, and a footer with the site's address. Inline styles
 * only; no image, no remote resource, no tracking of any kind.
 */
import type { RenderContext } from "./registry";
import { html, SafeHtml } from "./safeText";

export const layoutHtml = (
  { subject, body }: { subject: string; body: SafeHtml },
  context: RenderContext
): string =>
  html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f8;color:#1f2933;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;">
<div style="max-width:560px;margin:0 auto;padding:24px 16px;">
<p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#0b6e75;">${context.appName}</p>
<div style="background:#ffffff;border-radius:8px;padding:24px;">
${body}
</div>
<p style="margin:16px 0 0;font-size:13px;color:#616e7c;">${context.appName} &middot; <a href="${context.link("/")}" style="color:#616e7c;">${context.link("/")}</a></p>
</div>
</body>
</html>
`.toString();

export const layoutText = ({ body }: { body: string }, context: RenderContext): string =>
  `${context.appName}\n\n${body.trim()}\n\n-- \n${context.appName} - ${context.link("/")}\n`;
