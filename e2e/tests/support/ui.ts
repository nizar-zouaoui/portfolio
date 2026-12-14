/**
 * Small page helpers: what a user does, by role, label and visible text
 * (names as documented in results/P9.md).
 */
import { expect, Locator, Page } from "@playwright/test";

import { Account } from "./data";

// ---------------------------------------------------------------- forms ----

export const passwordField = (page: Page) =>
  page.getByRole("textbox", { name: "Password", exact: true });

export const fillLoginForm = async (
  page: Page,
  email: string,
  password: string,
) => {
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await passwordField(page).fill(password);
};

const fillAccountFields = async (page: Page, account: Account) => {
  await page.getByRole("textbox", { name: "Username" }).fill(account.username);
  await page
    .getByRole("textbox", { name: "Email address" })
    .fill(account.email);
  await passwordField(page).fill(account.password);
  await page
    .getByRole("textbox", { name: "Confirm password" })
    .fill(account.password);
};

/**
 * Client sign-up page, as a patient. Ends on the confirmation page ("check
 * your inbox"), signed in, with the address not confirmed yet.
 */
export const signUpThroughClient = async (page: Page, account: Account) => {
  await page.goto("/sign-up");
  await page.getByRole("button", { name: /I am a patient/ }).click();
  await fillAccountFields(page, account);
  await page.getByRole("button", { name: "Create account" }).click();
};

export type PracticeDetails = {
  name: string;
  city: string;
  street?: string;
  phone: string;
  licence: string;
};

/**
 * Client sign-up page, as a dentist: the account and the practice details.
 * Ends on the application page, signed in, with the application filled in
 * and waiting for the address to be confirmed (it is sent from there).
 */
export const signUpAsDentistThroughClient = async (
  page: Page,
  account: Account,
  practice: PracticeDetails,
) => {
  await page.goto("/sign-up");
  await page.getByRole("button", { name: /I am a dentist/ }).click();
  await fillAccountFields(page, account);
  await page
    .getByRole("textbox", { name: "Practice name" })
    .fill(practice.name);
  await page.getByRole("textbox", { name: "City" }).fill(practice.city);
  if (practice.street)
    await page.getByRole("textbox", { name: "Street" }).fill(practice.street);
  await page
    .getByRole("textbox", { name: "Phone number" })
    .fill(practice.phone);
  await page
    .getByRole("textbox", { name: "Licence number" })
    .fill(practice.licence);
  await page.getByRole("button", { name: "Create account" }).click();
};

/** Client login page. */
export const signInThroughClient = async (
  page: Page,
  email: string,
  password: string,
) => {
  await page.goto("/login");
  await fillLoginForm(page, email, password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

/** Dashboard login page. */
export const signInThroughDashboard = async (
  page: Page,
  email: string,
  password: string,
) => {
  await page.goto("/dashboard/login");
  await fillLoginForm(page, email, password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

// ----------------------------------------------------------- navigation ----

/**
 * The "Sign in" link of the bar a signed-out visitor sees (the patient
 * site's navbar, the dashboard's top bar). The footer has one too.
 */
export const barSignIn = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: "Sign in", exact: true });

/** The dashboard of an account with clinic access is showing. */
export const expectClinicDashboard = async (page: Page) => {
  // The sidebar (and the home page) link to both clinic sections.
  await expect(
    page.getByRole("link", { name: "Patients", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Acts", exact: true }).first(),
  ).toBeVisible();
};

/**
 * Opens `path` as a signed-in visitor and expects no way into the dashboard:
 * no Dashboard item in the account menu and no "Go to the dashboard" link, once the page has
 * asked the server for the session's role (GET /api/session) and settled.
 */
export const expectNoDashboardEntry = async (page: Page, path: string) => {
  const asked = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/session" &&
      response.request().method() === "GET",
  );
  await page.goto(path);
  await asked;
  await page.waitForLoadState("networkidle");
  // Still signed in (no Sign in link), yet no way into the dashboard.
  await expect(barSignIn(page)).toHaveCount(0);
  // The menu holds the account's links, so open it before looking for one.
  await openAccountMenu(page);
  await expect(
    page.getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Go to the dashboard" }),
  ).toHaveCount(0);
};

/**
 * The patient site's account menu (every page, signed in): Find a dentist,
 * My appointments, Profile, My application and Dashboard when they apply,
 * then Sign out. Its button, in the bar's `navigation "Main"`, is named by
 * the username, or "Account" until the server has told the page the name, so
 * it is found as the bar's one menu button (`aria-haspopup`) instead. Opens
 * the menu when it is closed; the links it holds are then reachable by role
 * and name, and following one closes it again.
 */
export const openAccountMenu = async (page: Page) => {
  const button = page
    .getByRole("navigation", { name: "Main" })
    .locator("button[aria-haspopup][aria-expanded]");
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
};

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The dashboard top bar's user menu: its button is named by the username and,
 * when the account has one, its role ("Amira Ben Salah, Dentist").
 */
export const openUserMenu = async (page: Page, username: string) => {
  await page
    .getByRole("banner")
    .getByRole("button", { name: new RegExp(`^${escapeRegExp(username)}(, [A-Za-z]+)?$`) })
    .click();
};

export const logoutFromDashboard = async (page: Page, username: string) => {
  await openUserMenu(page, username);
  await page.getByRole("button", { name: "Sign out" }).click();
};

// ---------------------------------------------------------------- lists ----

export const searchList = async (page: Page, keyword: string) => {
  const responded = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      new URL(response.url()).searchParams.get("keyword") === keyword,
  );
  // Each list names its search after what it holds ("Search patients", "Search acts").
  await page.getByRole("searchbox", { name: /^Search / }).fill(keyword);
  await responded;
};

/** Body rows of the list's table. */
export const tableRows = (page: Page) =>
  page.getByRole("table").getByRole("rowgroup").nth(1).getByRole("row");

export const rowWith = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text });

/** A row's first cell: the row header (`th scope="row"`, the name) where the table has one. */
export const firstCell = (row: Locator) => row.getByRole("rowheader").or(row.getByRole("cell")).first();

/** The first cell's text of every body row (name, act or date column). */
export const firstColumn = async (page: Page) => {
  const rows = tableRows(page);
  const texts: string[] = [];
  for (const row of await rows.all())
    texts.push((await firstCell(row).innerText()).trim());
  return texts;
};

/** The app's open confirmation dialog (shared ConfirmDialog, role alertdialog). */
export const confirmDialog = (page: Page) => page.getByRole("alertdialog");

/**
 * Answers the next confirmation dialog of the app and returns its message.
 * Call it before the click that opens the dialog and await it after: it
 * waits for the dialog, reads the message, then presses the button that
 * names the action (`accept`) or Cancel, and waits until the dialog is gone.
 */
export const answerNextConfirm = async (page: Page, accept: boolean) => {
  const dialog = confirmDialog(page);
  await dialog.waitFor({ state: "visible" });
  const describedBy = await dialog.getAttribute("aria-describedby");
  const message = describedBy
    ? await page.locator(`[id="${describedBy}"]`).innerText()
    : await dialog.innerText();
  // The buttons of the dialog: the answer that declines first, the action last.
  const buttons = dialog.getByRole("button");
  await (accept ? buttons.last() : buttons.first()).click();
  await dialog.waitFor({ state: "hidden" });
  return message.trim();
};

/**
 * A message inside a form: the form's own line above the fields (a refused
 * sign-in, sign-up or save) or a field's error, both `role="alert"`.
 */
export const formAlert = (page: Page, text: string | RegExp): Locator =>
  page.getByRole("form").getByRole("alert").filter({ hasText: text });

export const toast = (page: Page, text: string | RegExp): Locator =>
  page
    .getByRole("alert")
    .or(page.getByRole("status"))
    .filter({ hasText: text });

/**
 * The answer to a login form: both apps post the credentials to the Next
 * server's POST /api/session, which signs in at the auth API and answers its
 * status and message (never a token).
 */
export const isLoginResponse = (response: {
  url(): string;
  request(): { method(): string };
}) =>
  response.request().method() === "POST" &&
  new URL(response.url()).pathname === "/api/session";

// -------------------------------------------------------------- booking ----

/** "Thu 17 Dec": how the booking picker names a day (YYYY-MM-DD). */
export const shortDay = (date: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  const part = (type: string) => parts.find((entry) => entry.type === type)!.value;
  return `${part("weekday")} ${part("day")} ${part("month")}`;
};

/** The "Book an appointment" card of a dentist's page. */
export const bookingCard = (page: Page) => page.getByRole("region", { name: "Book an appointment" });

/**
 * The booking picker, days first: picks the reason, then the day among the
 * days with a free time (its button pressed), and returns the group of that
 * day's times, which shows only once the day is picked.
 */
export const openBookingDay = async (page: Page, reason: string, date: string) => {
  const booking = bookingCard(page);
  await booking.getByRole("group", { name: "Reason for the visit" }).getByRole("radio", { name: new RegExp(reason) }).check();
  const day = booking
    .getByRole("group", { name: "Days with a free time" })
    .getByRole("button", { name: new RegExp(`^${shortDay(date)}, `) });
  await day.click();
  await expect(day).toHaveAttribute("aria-pressed", "true");
  const times = booking.getByRole("group", { name: new RegExp(`^${shortDay(date)}`) });
  await expect(times).toBeVisible();
  return times;
};

/** A price as both apps write it: "40 DT", "40.500 DT" (the app's one currency). */
export const dinars = (amount: number) =>
  `${Number.isInteger(amount) ? amount.toLocaleString("en-GB") : amount.toFixed(3)} DT`;
