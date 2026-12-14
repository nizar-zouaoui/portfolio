/**
 * Photographs every screen of both apps (see README.md in this folder).
 * Seeds the stack, then for each theme (light, dark) and width (1280, 390)
 * signs each account in to a browser context of its own and takes the
 * pictures of the screens in screens.ts. Prints a table of what was saved
 * and fails when any screen threw.
 */
import { BrowserContext, Page, test } from "@playwright/test";
import path from "node:path";

import {
  App,
  ensureFolder,
  fileName,
  pad,
  ScreenResult,
  settle,
  ShotRecord,
  THEMES,
  VIEWPORTS,
  writeIndex,
} from "./lib";
import { buildScreens, Ctx, Ephemerals, UNREACHABLE, Who } from "./screens";
import {
  makePatient,
  makeUnconfirmedPatient,
  Persona,
  seed as seedData,
} from "./seed";
import { gatewayOrigin } from "../src/config";
import { createSession } from "../tests/support/fixtures";

const OUT = process.env.SHOTS_OUT;
const ONLY = process.env.SHOTS_ONLY
  ? new RegExp(process.env.SHOTS_ONLY)
  : undefined;
const log = (message: string) => console.log(`[shots] ${message}`);

const WHO_ORDER: Who[] = [
  "visitor",
  "fresh",
  "booker",
  "mailuser",
  "patient",
  "unconfirmedPatient",
  "pending",
  "rejected",
  "doctor",
  "unconfirmedDoctor",
  "newDoctor",
  "admin",
];

test("photograph every screen", async ({ browser }) => {
  test.setTimeout(0);
  if (!OUT)
    throw new Error(
      "SHOTS_OUT is not set: run this through `pnpm shots [folder]`",
    );
  ensureFolder(OUT);
  ensureFolder(path.join(OUT, "_failed"));

  log("seeding the data");
  const seed = await seedData(log);
  const screens = buildScreens(seed).filter(
    (screen) => !ONLY || ONLY.test(`${screen.app}-${screen.screen}`),
  );
  log(
    `${screens.length} screens, ${THEMES.length} themes, ${VIEWPORTS.length} widths`,
  );

  const records: ShotRecord[] = [];
  const results: ScreenResult[] = [];

  const makeEphemerals = async (index: number): Promise<Ephemerals> => {
    const profile = (name: string) => ({
      fullName: name,
      birthDate: "1992-02-02",
      phoneNumber: "+216 55 000 000",
    });
    const [fresh, booker, mailuser] = await Promise.all([
      makePatient("fresh", profile("Yasmine Karoui")),
      makePatient("booker", profile("Amine Gharbi")),
      makeUnconfirmedPatient("mailuser"),
    ]);
    return { fresh, booker, mailuser, index };
  };

  const account = (who: Who, ephemerals: Ephemerals): Persona | undefined => {
    switch (who) {
      case "visitor":
        return undefined;
      case "fresh":
      case "booker":
      case "mailuser":
        return ephemerals[who];
      default:
        return seed[who];
    }
  };

  let combo = 0;
  for (const theme of process.env.SHOTS_FAST ? THEMES.slice(0, 1) : THEMES) {
    for (const viewport of process.env.SHOTS_FAST
      ? VIEWPORTS.slice(0, 1)
      : VIEWPORTS) {
      const ephemerals = await makeEphemerals(combo++);
      log(`${theme} ${viewport.width}: ${screens.length} screens`);
      for (const who of WHO_ORDER) {
        const mine = screens.filter((screen) => screen.who === who);
        if (mine.length === 0) continue;
        const me = account(who, ephemerals);
        const context: BrowserContext = await browser.newContext({
          baseURL: gatewayOrigin(),
          ignoreHTTPSErrors: true,
          viewport,
          colorScheme: theme,
          timezoneId: "Africa/Tunis",
          locale: "en-US",
          deviceScaleFactor: 1,
        });
        // The apps' own stored preference, so it is the real dark mode.
        await context.addInitScript((value) => {
          try {
            window.localStorage.setItem("theme", value);
          } catch {
            // Storage blocked: the colour scheme above still applies.
          }
          // The Next development server draws its own round "N" badge: not part of the app.
          document.addEventListener("DOMContentLoaded", () => {
            const style = document.createElement("style");
            style.textContent = "nextjs-portal { display: none !important; }";
            document.head.appendChild(style);
          });
        }, theme);
        if (me) await createSession(context, me);

        for (const screen of mine) {
          const result: ScreenResult = {
            app: screen.app,
            screen: screen.screen,
            theme,
            width: viewport.width,
            status: "saved",
            files: [],
            states: [],
          };
          const page: Page = await context.newPage();
          const shot: Ctx["shot"] = async (state = "default", options = {}) => {
            const file = fileName(
              screen.app as App,
              screen.screen,
              state,
              theme,
              viewport.width,
            );
            if (options.toast) await page.waitForTimeout(100);
            else await settle(page);
            // A modal dialog is fixed to the viewport: its picture is the viewport, where the dialog is (a panel inside the page is photographed with the page).
            // Otherwise from the top, so a sticky bar sits where it belongs.
            const dialog = page
              .locator('[role="dialog"], [role="alertdialog"]')
              .first();
            const dialogOpen =
              options.viewport === true ||
              ((await dialog.count()) > 0 &&
                (await dialog
                  .evaluate(
                    (element) =>
                      element.closest(".fixed, .dialog-backdrop") !== null ||
                      getComputedStyle(element).position === "fixed",
                  )
                  .catch(() => false)));
            if (!dialogOpen) await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({
              path: path.join(OUT, file),
              fullPage: !options.toast && !dialogOpen,
              animations: "disabled",
              caret: "hide",
            });
            records.push({
              file,
              app: screen.app,
              screen: screen.screen,
              state,
              theme,
              width: viewport.width,
            });
            result.files.push(file);
            result.states.push(state);
          };
          try {
            await screen.run({ page, seed, me, ephemerals, shot });
          } catch (error) {
            result.status = "failed";
            // The first line and the start of Playwright's call log (which element, why it waited).
            result.error = (error as Error).message
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean)
              .slice(0, 4)
              .join(" / ")
              .slice(0, 500);
            await page
              .screenshot({
                path: path.join(
                  OUT,
                  "_failed",
                  `${screen.app}-${screen.screen}--${theme}-${viewport.width}.png`,
                ),
                fullPage: true,
              })
              .catch(() => undefined);
          }
          results.push(result);
          await page.close().catch(() => undefined);
        }
        await context.close();
      }
    }
  }

  // The index holds each picture once (the last one wins when a state repeats).
  const unique = new Map(records.map((record) => [record.file, record]));
  writeIndex(OUT, [...unique.values()]);

  // ------------------------------------------------------------- the table
  const keys = [...new Set(results.map((r) => `${r.app} ${r.screen}`))];
  console.log(
    "\n" + pad("screen", 44) + pad("saved", 8) + pad("failed", 8) + "states",
  );
  for (const key of keys) {
    const rows = results.filter((r) => `${r.app} ${r.screen}` === key);
    const saved = rows.filter((r) => r.status === "saved").length;
    const failed = rows.length - saved;
    const states = [...new Set(rows.flatMap((r) => r.states))];
    console.log(
      pad(key, 44) + pad(saved, 8) + pad(failed, 8) + states.join(", "),
    );
  }
  console.log(`\n${unique.size} pictures saved in ${OUT}`);
  for (const gone of UNREACHABLE)
    console.log(`NOT REACHABLE: ${gone.app} ${gone.screen}: ${gone.reason}`);
  const failures = results.filter((r) => r.status === "failed");
  for (const failure of failures)
    console.log(
      `FAILED: ${failure.app} ${failure.screen} (${failure.theme} ${failure.width}): ${failure.error}`,
    );
  if (failures.length > 0)
    throw new Error(
      `${failures.length} screen run(s) failed; see the list above`,
    );
});
