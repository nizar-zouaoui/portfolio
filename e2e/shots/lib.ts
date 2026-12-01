import { expect, Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
] as const;
export type Width = (typeof VIEWPORTS)[number]["width"];

export type App = "client" | "dashboard";

/** One saved picture. */
export type ShotRecord = {
  file: string;
  app: App;
  screen: string;
  state: string;
  theme: Theme;
  width: number;
};

/** What happened to one screen in one theme and width. */
export type ScreenResult = {
  app: App;
  screen: string;
  theme: Theme;
  width: number;
  status: "saved" | "failed";
  files: string[];
  states: string[];
  error?: string;
};

/** Letters, digits and single hyphens only: the parts of a file name never hold "--". */
export const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const fileName = (app: App, screen: string, state: string, theme: Theme, width: number) =>
  `${app}-${slug(screen)}-${slug(state)}--${theme}-${width}.png`;

/**
 * Waits until the page has stopped changing: loaded, no request in flight,
 * fonts ready and (unless the picture is about a toast) no toast on screen,
 * for example the "Welcome" toast every sign-in shows for two seconds.
 */
export const settle = async (page: Page, { keepToasts = false }: { keepToasts?: boolean } = {}) => {
  await page.waitForLoadState("load");
  await page.waitForLoadState("networkidle").catch(() => undefined);
  if (!keepToasts)
    await page
      .locator("div[data-position]")
      .waitFor({ state: "detached", timeout: 8000 })
      .catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
};

export const ensureFolder = (folder: string) => fs.mkdirSync(folder, { recursive: true });

export const writeIndex = (folder: string, records: ShotRecord[]) =>
  fs.writeFileSync(
    path.join(folder, "index.json"),
    JSON.stringify(
      [...records].sort((a, b) => a.file.localeCompare(b.file)),
      null,
      2
    ) + "\n"
  );

/** A fixed width for the table of results. */
export const pad = (text: string | number, length: number) => String(text).padEnd(length);

export const visible = async (page: Page, text: string | RegExp, options: { exact?: boolean } = {}) =>
  expect(page.getByText(text, options).filter({ visible: true }).first(), `text ${String(text)} on ${page.url()}`).toBeVisible({
    timeout: 30_000,
  });
