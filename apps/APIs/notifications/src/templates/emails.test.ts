/**
 * The rules every one of the fourteen emails keeps (docs/design/pages.md,
 * "Emails"), checked on each template rendered with sample data.
 */
import { describe, expect, it } from "vitest";

import { COLOR, FONT_STACK } from "./emailTheme";
import { PRODUCTION_TEMPLATES } from "./production";
import type { EmailTemplate, TemplateData } from "./registry";
import { renderContext, renderEmail } from "./render";

const context = renderContext("https://clinic.example.test/");

const TOKEN = "q7Vd2kLm9RtYw3ZbN5xHc8JfPaE1uGsT4oIeA6yDhXw";
const WHEN = { startsAt: "2026-12-17T08:00:00.000Z", timeZone: "Africa/Tunis" };
const NAMES = { doctorName: "Dr. Sample Doctor", practiceName: "Sample Dental Practice" };

/** Sample data of every template, by name. */
const SAMPLES: Record<string, TemplateData> = {
  "email-confirmation": { token: TOKEN, validHours: 24 },
  "email-change-confirmation": { token: TOKEN, validHours: 24 },
  "email-change-requested": { maskedNewEmail: "sa***@e***.test", validHours: 24 },
  "password-reset": { token: TOKEN, validMinutes: 30 },
  "password-changed": {},
  "booking-confirmed": { ...WHEN, ...NAMES },
  "booking-received": { ...WHEN, patientName: "Sample Patient" },
  "booking-cancelled": { ...WHEN, ...NAMES, cancelledBy: "practice" },
  "booking-cancelled-by-patient": { ...WHEN, patientName: "Sample Patient" },
  "booking-moved": { ...WHEN, ...NAMES },
  "appointment-reminder": { ...WHEN, ...NAMES },
  "doctor-application-approved": {},
  "doctor-application-refused": {},
  "account-linked": { practiceName: "Sample Dental Practice" },
};

/** Data that is text typed by a person: the fields to fill with markup to see it escaped. */
const FREE_TEXT = ["doctorName", "practiceName", "patientName", "maskedNewEmail"];
const HOSTILE = `<b onclick="x">&'</b>`;

const render = (template: EmailTemplate, data: TemplateData) => renderEmail(template, data, context);
const hexValues = new Set<string>(Object.values(COLOR));

/** The opening tags of `name` elements in `html`. */
const tags = (markup: string, name: string) => markup.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
const styles = (markup: string) => [...markup.matchAll(/style="([^"]*)"/g)].map((match) => match[1]);
const decode = (value: string) =>
  value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#96;/g, "`")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&amp;/g, "&");
const visibleText = (markup: string) =>
  decode(markup.replace(/<title>[\s\S]*?<\/title>/, "").replace(/<style>[\s\S]*?<\/style>/, "").replace(/<[^>]*>/g, " "));

describe("the fourteen emails", () => {
  it("are all here, each with sample data", () => {
    expect(PRODUCTION_TEMPLATES).toHaveLength(14);
    expect(PRODUCTION_TEMPLATES.map((template) => template.name).sort()).toEqual(Object.keys(SAMPLES).sort());
  });

  describe.each(PRODUCTION_TEMPLATES.map((template) => [template.name, template] as const))("%s", (name, template) => {
    const email = render(template, SAMPLES[name]);

    it("uses tables and inline styles only: no image, script, link, frame or url()", () => {
      expect(email.html).not.toMatch(/<img|<script|<link|<iframe|<svg|<video|url\(|@import|@font-face/i);
      expect(email.html).toContain('role="presentation"');
    });

    it("has exactly one style block: one media query for the phone, and only three class names", () => {
      const blocks = [...email.html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((match) => match[1]);
      expect(email.html.match(/<style/g)).toHaveLength(1);
      expect(blocks).toHaveLength(1);
      expect(blocks[0].match(/@media/g)).toEqual(["@media"]);
      expect(blocks[0]).toContain("@media (max-width:600px){");
      expect(blocks[0]).toContain(".em-card{padding:24px !important;}");
      expect(blocks[0]).toContain(".em-title{font-size:24px !important;line-height:30px !important;}");
      expect(blocks[0]).toContain(".em-button{width:100% !important;}");
      expect(blocks[0]).not.toMatch(/url\(|@import|@font-face|@charset|expression/i);
      const classes = [...email.html.matchAll(/\sclass="([^"]*)"/g)].map((match) => match[1]);
      for (const name of classes) expect(["em-card", "em-title", "em-button"]).toContain(name);
      expect(classes).toEqual(expect.arrayContaining(["em-card", "em-title", "em-button"]));
    });

    it("is at most 600px wide and fluid below", () => {
      expect(email.html).toContain("width:100%;max-width:600px;");
      for (const [, width] of email.html.matchAll(/\swidth="(\d+)"/g)) expect(Number(width)).toBeLessThanOrEqual(600);
      for (const [, width] of email.html.matchAll(/[;"]width:(\d+)px/g)) expect(Number(width)).toBeLessThanOrEqual(600);
    });

    it("sets literal light-theme colours on every cell, and nothing transparent", () => {
      expect(email.html).not.toMatch(/transparent|rgba?\(|hsla?\(|inherit|currentcolor|var\(|background:none/i);
      for (const tag of [...tags(email.html, "td"), ...tags(email.html, "table")]) {
        expect(tag, tag).toMatch(/[^-]color:#[0-9a-f]{6};/);
        if (!/background:#[0-9a-f]{6};/.test(tag)) expect(tag, tag).toMatch(/^<td\b/);
      }
      // The one cell inside a table that has the ground, border and rounded corners paints no
      // background of its own (it would cover the corners and the border); no other cell is without.
      const bare = [...email.html.matchAll(/<td\b(?:(?!background:#)[^>])*>/g)].map((match) => match.index);
      const carriers = [...email.html.matchAll(/<table\b[^>]*background:#[0-9a-f]{6};[^>]*border:1px solid #[0-9a-f]{6};border-radius:\d+px;[^>]*><tr><td\b/g)];
      expect(bare.length).toBe(carriers.length);
      for (const carrier of carriers) expect(bare).toContain((carrier.index ?? 0) + carrier[0].length - 3);
      for (const style of styles(email.html))
        for (const [color] of style.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) expect(hexValues.has(color), color).toBe(true);
    });

    it("sets Nunito Sans first, then Arial, Helvetica, sans-serif, wherever a font is set", () => {
      const fonts = [...email.html.matchAll(/font-family:([^;"]*)/g)].map((match) => decode(match[1]));
      expect(fonts.length).toBeGreaterThan(5);
      for (const font of fonts) expect(font).toBe(FONT_STACK);
      expect(FONT_STACK.startsWith("'Nunito Sans', Arial, Helvetica, sans-serif")).toBe(true);
    });

    it("has one button, whose label starts with a capital letter and no full stop", () => {
      const buttons = [...email.html.matchAll(/padding:14px 28px;[^"]*">([^<]*)<\/a>/g)].map((match) => match[1]);
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).toMatch(/^[A-Z][^.!]*$/);
    });

    it("has the header, the card, the link line and the footer in the layout's order", () => {
      const order = [">d</td>", ">Dentini</td>", "<h1 ", "If the button does not work, copy this link into your browser:", "Dentini &middot; "];
      const places = order.map((part) => email.html.indexOf(part));
      expect(places.every((place) => place >= 0)).toBe(true);
      expect([...places].sort((a, b) => a - b)).toEqual(places);
    });

    it("follows the voice: sentence case, no exclamation mark, no em dash", () => {
      for (const value of [email.subject, email.text, visibleText(email.html)]) {
        expect(value).not.toMatch(/!|—|–/);
      }
      const title = decode(/<h1[^>]*>([^<]*)<\/h1>/.exec(email.html)?.[1] ?? "");
      expect(title).toMatch(/^[A-Z][^.!]*$/);
      expect(title).not.toMatch(/ [A-Z][a-z]/);
    });

    it("has a plain-text version with the same links and no markup", () => {
      expect(email.text).not.toMatch(/<[a-z/][^>]*>/i);
      for (const [, href] of email.html.matchAll(/href="([^"]*)"/g)) {
        const url = decode(href);
        if (url !== context.link("/")) expect(email.text, url).toContain(url);
      }
      expect(email.text.startsWith("Dentini\n\n")).toBe(true);
      expect(email.text.endsWith("-- \nDentini - https://clinic.example.test/\n")).toBe(true);
    });

    it("says every fact of the plain text in the HTML too", () => {
      const shown = visibleText(email.html).replace(/\s+/g, " ");
      for (const value of Object.values(SAMPLES[name]))
        if (typeof value === "string" && !/^\d{4}-|^Africa|^[A-Za-z0-9_-]{43}$|^practice$/.test(value))
          expect(shown, value).toContain(value);
    });

    it("escapes every value a person typed, in the HTML", () => {
      const data = Object.fromEntries(
        Object.entries(SAMPLES[name]).map(([field, value]) => [field, FREE_TEXT.includes(field) ? HOSTILE : value])
      );
      if (!Object.keys(data).some((field) => FREE_TEXT.includes(field))) return;
      const hostile = render(template, data);
      expect(hostile.html).not.toContain("<b onclick");
      expect(hostile.html).not.toContain(HOSTILE);
      expect(hostile.html).toContain("&lt;b onclick=&quot;x&quot;&gt;&amp;&#39;&lt;/b&gt;");
    });

    it("keeps every address on the site", () => {
      for (const [url] of email.html.matchAll(/https?:\/\/[^"<\s]+/g))
        expect(url.startsWith("https://clinic.example.test/")).toBe(true);
    });
  });
});
