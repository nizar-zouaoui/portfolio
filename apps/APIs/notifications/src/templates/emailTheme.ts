/**
 * The look of the emails, in one place: the light-theme token values of the
 * design system as literal hex values (a mail client knows no CSS variable),
 * the font stack, and the builders of the inline styles. Nothing here is
 * data: every string is a constant of this file, so it may be written into
 * markup as it is. If a light-theme token value changes in tokens.json,
 * change the same value here (docs/design/pages.md, "Emails").
 */
import { SafeHtml } from "./safeText";

/** Light-theme token values (token in the comment). */
export const COLOR = {
  bg: "#f4f8f7", // --bg
  surface: "#ffffff", // --surface
  muted: "#eff5f4", // --surface-muted
  border: "#dce6e4", // --border
  text: "#172624", // --text
  textMuted: "#45574f", // --text-muted
  textSubtle: "#566966", // --text-subtle
  primary: "#11705f", // --primary
  onPrimary: "#ffffff", // --on-primary
  primaryText: "#0e6556", // --primary-text
  warning: "#7a5100", // --warning
  warningSoft: "#fcf1d6", // --warning-soft
  warningBorder: "#eed8a2", // --warning-border
  info: "#285889", // --info
  infoSoft: "#e6eff9", // --info-soft
  infoBorder: "#bfd4ec", // --info-border
} as const;

/** Nunito Sans first, then the fonts every client has. */
export const FONT_STACK = "'Nunito Sans', Arial, Helvetica, sans-serif";

/** The widest an email gets, in pixels. */
export const MAX_WIDTH = 600;

/** Constant markup (never data): the one door through which a style string enters a template. */
export const raw = (value: string) => new SafeHtml(value);

/** Background, text colour and font of one element: every cell sets its own, a client inherits nothing. */
export const look = (background: string, color: string, extra = "") =>
  `background:${background};color:${color};font-family:${FONT_STACK};${extra}`;

/** The style attribute of an element that has no cell of its own (a link, an emphasis), see `look`. */
export const styleOf = (background: string, color: string, extra = "") =>
  raw(`style="${look(background, color, extra)}"`);

/**
 * The attributes of a table or a cell: the background twice (the `bgcolor`
 * attribute for old clients, the style for the rest), the text colour and the
 * font, then `extra` style declarations.
 */
export const cell = (background: string, color: string, extra = "") =>
  raw(`bgcolor="${background}" style="${look(background, color, extra)}"`);

/** A text element's style: its background (that of the cell it sits on), colour, font and size. */
export const text = (background: string, color: string, size: number, lineHeight: number, extra = "") =>
  raw(
    `style="margin:0;${look(background, color, `font-size:${size}px;line-height:${lineHeight}px;${extra}`)}"`
  );

/**
 * The attributes of the one cell inside a table that carries the ground,
 * border and rounded corners (the card, the detail box, the callout): the
 * cell paints no background of its own, so it never covers the corners or the
 * border. Cells nested deeper set their own background.
 */
export const carried = (color: string, extra = "") =>
  raw(`style="color:${color};font-family:${FONT_STACK};${extra}"`);
