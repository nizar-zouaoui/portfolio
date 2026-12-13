/**
 * The parts an email is made of, in the order the layout draws them
 * (docs/design/pages.md, "Emails"): the heading, the body text, an optional
 * callout, the detail list, the one button, the link line and the small
 * print. A template composes them with `emailBody`; no template carries a
 * style of its own. Every text goes through the `html` tag, so a data value
 * is escaped wherever it is put.
 */
import { carried, cell, COLOR, raw, styleOf, text } from "./emailTheme";
import { html, SafeHtml } from "./safeText";

/** Text for a part: a plain string (escaped) or HTML built with the `html` tag. */
export type Content = string | SafeHtml;

type PartKind = "heading" | "text" | "callout" | "details" | "button" | "fallback" | "small-print";

/** One row of the card. */
export type Part = { kind: PartKind; html: SafeHtml };

const part = (kind: PartKind, markup: SafeHtml): Part => ({ kind, html: markup });

const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

/** The opening tag of a full-width table on `background`. */
export const openTable = (background: string, extra = "") =>
  raw(`<table ${TABLE} ${cell(background, COLOR.text, `width:100%;border-collapse:separate;${extra}`).toString()}>`);

/** The title: one short sentence, never a greeting. */
export const heading = (title: Content): Part =>
  part(
    "heading",
    html`<h1 class="em-title" ${text(COLOR.surface, COLOR.text, 26, 32, "font-weight:700;letter-spacing:-0.01em;")}>${title}</h1>`
  );

/** Body text: plain words, 12px between paragraphs. */
export const paragraphs = (...items: Content[]): Part =>
  part(
    "text",
    html`${items.map(
      (item, index) =>
        html`<p ${text(COLOR.surface, COLOR.textMuted, 16, 26, `font-weight:400;margin:0 0 ${index === items.length - 1 ? 0 : 12}px 0;`)}>${item}</p>`
    )}`
  );

export type CalloutTone = "warning" | "info";

/** What the reader should check before anything else. */
export const callout = ({ tone, title, body }: { tone: CalloutTone; title: Content; body: Content }): Part => {
  const colors =
    tone === "warning"
      ? { background: COLOR.warningSoft, edge: COLOR.warningBorder, title: COLOR.warning }
      : { background: COLOR.infoSoft, edge: COLOR.infoBorder, title: COLOR.info };
  return part(
    "callout",
    html`${openTable(colors.background, `border:1px solid ${colors.edge};border-radius:12px;`)}<tr><td ${carried(COLOR.text, "padding:14px 16px;font-size:15px;line-height:22px;")}><strong ${styleOf(colors.background, colors.title)}>${title}</strong><br>${body}</td></tr></table>`
  );
};

/** One fact of the detail list. `big` is for the date, the first row: `value` is the day, `sub` the time under it. */
export type DetailRow = { label: string; value: string; sub?: string; big?: boolean };

const detailRow = ({ label, value, sub, big }: DetailRow, index: number): SafeHtml => {
  const top = index === 0 ? 0 : 12;
  const rule = index === 0 ? "" : `border-top:1px solid ${COLOR.border};`;
  const valueHtml = big
    ? html`<div ${text(COLOR.muted, COLOR.text, 20, 28, "font-weight:700;letter-spacing:-0.005em;")}>${value}</div>${sub ? html`<div ${text(COLOR.muted, COLOR.text, 16, 24, "font-weight:600;")}>${sub}</div>` : ""}`
    : html`<div ${text(COLOR.muted, COLOR.text, 16, 24, "font-weight:600;")}>${value}</div>`;
  return html`<tr><td width="72" valign="top" ${cell(COLOR.muted, COLOR.textSubtle, `width:72px;padding:${top}px 12px 12px 0;${rule}font-size:14px;line-height:${big ? 28 : 24}px;font-weight:600;`)}>${label}</td><td valign="top" ${cell(COLOR.muted, COLOR.text, `padding:${top}px 0 12px 0;${rule}`)}>${valueHtml}</td></tr>`;
};

/** The facts of the message, on the muted surface. Nothing is drawn when there are no rows. */
export const detailsTable = (rows: DetailRow[]): Part | undefined =>
  rows.length === 0
    ? undefined
    : part(
        "details",
        html`${openTable(COLOR.muted, `border:1px solid ${COLOR.border};border-radius:12px;`)}<tr><td ${carried(COLOR.text, "padding:20px 20px 8px 20px;")}>${openTable(COLOR.muted)}${rows.map(detailRow)}</table></td></tr></table>`
      );

/** The one button of the email: a link in a cell, its label starting with a verb or naming the page. */
export const button = (label: string, url: string): Part =>
  part(
    "button",
    html`<table class="em-button" role="presentation" cellpadding="0" cellspacing="0" border="0" ${cell(COLOR.surface, COLOR.text)}><tr><td align="center" ${cell(COLOR.primary, COLOR.onPrimary, "border-radius:10px;")}><a href="${url}" ${styleOf(COLOR.primary, COLOR.onPrimary, "display:inline-block;padding:14px 28px;font-size:16px;line-height:20px;font-weight:700;text-decoration:none;border-radius:10px;")}>${label}</a></td></tr></table>`
  );

/** Under the button: the address to copy when the button does not work. */
export const fallbackLine = (url: string): Part =>
  part(
    "fallback",
    html`<p ${text(COLOR.surface, COLOR.textSubtle, 14, 22)}>If the button does not work, copy this link into your browser:</p><p ${text(COLOR.surface, COLOR.primaryText, 14, 22, "margin:4px 0 0 0;word-break:break-all;")}><a href="${url}" ${styleOf(COLOR.surface, COLOR.primaryText, "text-decoration:underline;")}>${url}</a></p>`
  );

/** Below a rule: the reassurance (if you did not ask for this) and the small print, 8px apart. */
export const smallPrint = (...notes: Content[]): Part | undefined =>
  notes.length === 0
    ? undefined
    : part(
        "small-print",
        html`${openTable(COLOR.surface)}<tr><td height="1" ${cell(COLOR.border, COLOR.textSubtle, "height:1px;font-size:1px;line-height:1px;")}>&nbsp;</td></tr><tr><td ${cell(COLOR.surface, COLOR.textSubtle, "padding:20px 0 0 0;")}>${notes.map(
          (note, index) =>
            html`<p ${text(COLOR.surface, COLOR.textSubtle, 14, 22, `margin:0 0 ${index === notes.length - 1 ? 0 : 8}px 0;`)}>${note}</p>`
        )}</td></tr></table>`
      );

/** The space under a part, in pixels, given the part that follows it. */
const gapAfter = (current: Part, next: Part): number => {
  if (current.kind === "heading") return 12;
  if (current.kind === "button") return next.kind === "fallback" || next.kind === "small-print" ? 20 : 24;
  return 24;
};

/** The rows of the card, in the order given, spaced as the layout says. Parts that are not there are left out. */
export const emailBody = (...items: (Part | undefined | false)[]): SafeHtml => {
  const parts = items.filter((item): item is Part => Boolean(item));
  const rows = parts
    .map((current, index) => {
      const next = parts[index + 1];
      const gap = next ? gapAfter(current, next) : 0;
      return html`<tr><td ${cell(COLOR.surface, COLOR.text, `padding:0 0 ${gap}px 0;`)}>${current.html}</td></tr>`;
    });
  return html`${rows}`;
};
