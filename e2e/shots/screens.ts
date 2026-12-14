/**
 * The list of screens the tool photographs: for each one the app, a name,
 * the account it is seen as and what to do on the page. A screen takes one
 * picture per state with `shot(state)`; the tool repeats the list in light
 * and dark and at desktop and phone width.
 *
 * A screen that cannot be reached must throw (it is then reported and the
 * run fails) or, when it is known to be impossible, be listed in UNREACHABLE
 * with the reason.
 */
import { expect, Page } from "@playwright/test";

import { App, visible } from "./lib";
import { Persona, Seed, tunisInstant } from "./seed";
import {
  confirmationPath,
  resetPasswordPath,
  waitForMessage,
} from "../src/mail";
import { uniqueId } from "../tests/support/data";
import { fillLoginForm, passwordField } from "../tests/support/ui";

/** The accounts a screen can be seen as. */
export type Who =
  | "visitor"
  | "admin"
  | "doctor"
  | "newDoctor"
  | "patient"
  | "pending"
  | "rejected"
  | "unconfirmedPatient"
  | "unconfirmedDoctor"
  // Made again for every theme and width, because the screens that use them change something.
  | "fresh"
  | "booker"
  | "mailuser";

export type Ephemerals = {
  fresh: Persona;
  booker: Persona;
  mailuser: Persona;
  index: number;
};

export type Ctx = {
  page: Page;
  seed: Seed;
  /** The signed-in account of this screen (undefined for a visitor). */
  me?: Persona;
  ephemerals: Ephemerals;
  /**
   * Saves one picture of the page as it is. `toast: true` takes it at once,
   * of the viewport only; `viewport: true` waits as usual and takes the
   * viewport only (an open drawer). An open modal dialog is always the
   * viewport.
   */
  shot: (
    state?: string,
    options?: { toast?: boolean; viewport?: boolean },
  ) => Promise<void>;
};

export type Screen = {
  app: App;
  screen: string;
  who: Who;
  run: (c: Ctx) => Promise<void>;
};

/** Screens that cannot be photographed at all, with the reason (reported by the run). */
export const UNREACHABLE: { app: App; screen: string; reason: string }[] = [];

/** Whether the page is drawn in its phone form (the 390 window). */
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/**
 * Opens the account's menu of the bar: the patient site's account pill (on a
 * phone, the sheet of the menu button, which holds the same rows) or the
 * dashboard's user menu (on a phone, the avatar button). Done when its
 * "Sign out" shows.
 */
const openUserMenu = async (page: Page) => {
  const banner = page.getByRole("banner").filter({ visible: true });
  const trigger = banner
    .locator('button[aria-haspopup="true"]')
    .filter({ visible: true });
  const menuButton = banner
    .getByRole("button", { name: "Open the menu" })
    .filter({ visible: true });
  // The account button appears once the page knows who is signed in: wait for one of the two.
  await trigger.or(menuButton).first().waitFor();
  if ((await trigger.count()) > 0) {
    // Opened only if it is not open already.
    if ((await trigger.first().getAttribute("aria-expanded")) !== "true")
      await trigger.first().click();
  } else await menuButton.first().click();
  await expect(
    page
      .getByRole("button", { name: "Sign out" })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
};

/** The dashboard's clinic menu on a phone: the drawer of the menu button. */
const openDrawer = async (page: Page) => {
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Open the menu" })
    .filter({ visible: true })
    .first()
    .click();
  await expect(
    page
      .getByRole("button", { name: "Close the menu" })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
};

/** "Thu 17 Dec" (the booking picker's day buttons, the calendar's blocks). */
const shortDay = (date: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)!.value;
  return `${part("weekday")} ${part("day")} ${part("month")}`;
};

const open = async (
  page: Page,
  path: string,
  ready?: string | RegExp,
  options: { exact?: boolean } = {},
) => {
  // A link that differs from the current address by its fragment only does not reload the page.
  if (path.includes("#")) await page.goto("about:blank");
  await page.goto(path, { waitUntil: "domcontentloaded" });
  if (ready) await visible(page, ready, options);
};

const asClient = (screen: string, who: Who, run: Screen["run"]): Screen => ({
  app: "client",
  screen,
  who,
  run,
});
const asDashboard = (screen: string, who: Who, run: Screen["run"]): Screen => ({
  app: "dashboard",
  screen,
  who,
  run,
});

const DASH = "/dashboard";

const fillAccountFields = async (
  page: Page,
  who: { username: string; email: string; password: string },
) => {
  await page.getByRole("textbox", { name: "Username" }).fill(who.username);
  await page.getByRole("textbox", { name: "Email address" }).fill(who.email);
  await passwordField(page).fill(who.password);
  await page
    .getByRole("textbox", { name: "Confirm password" })
    .fill(who.password);
};

/** "Thursday 17 December" (the calendar's day columns and the day view's heading). */
const dayName = (date: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)!.value;
  return `${part("weekday")} ${part("day")} ${part("month")}`;
};

/** The open confirmation (role alertdialog) is answered with its safe button, the first. */
const keepIt = async (page: Page) => {
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button").first().click();
  await expect(dialog).toHaveCount(0);
};

export const buildScreens = (seed: Seed): Screen[] => {
  const D = seed.doctor;
  const { calendar, closed, bookingPicker } = seed.days;
  const bookUrl = (k: number) =>
    `/book?doctor=${D.slug}&act=${D.acts.checkup._id}&at=${encodeURIComponent(tunisInstant(5, "11:00", k * 30))}`;
  const actionableBlock = (page: Page, patient: string) =>
    page
      .getByRole("button", {
        name: new RegExp(`^\\w{3} \\d+ \\w{3}, \\d\\d:\\d\\d to .*${patient}`),
      })
      .first();
  const bookingCard = (page: Page) =>
    page.getByRole("region", { name: "Book an appointment" });
  /** Picks the booking picker's day `date` and answers the group of its times. */
  const pickDay = async (page: Page, date: string) => {
    const booking = bookingCard(page);
    await booking
      .getByRole("group", { name: "Days with a free time" })
      .getByRole("button", { name: new RegExp(`^${shortDay(date)}, `) })
      .click();
    const times = booking.getByRole("group", {
      name: new RegExp(`^${shortDay(date)}`),
    });
    await expect(times).toBeVisible();
    return times;
  };

  return [
    // =============================================================== client
    asClient("home", "visitor", async (c) => {
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("signed-out");
      if (isPhone(c.page)) {
        await c.page
          .getByRole("button", { name: "Open the menu" })
          .filter({ visible: true })
          .first()
          .click();
        await expect(
          c.page
            .getByRole("button", { name: "Close the menu" })
            .filter({ visible: true })
            .first(),
        ).toBeVisible();
        await c.shot("menu-sheet-open", { viewport: true });
      }
    }),
    asClient("home", "patient", async (c) => {
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("patient");
    }),
    asClient("home", "doctor", async (c) => {
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("dentist");
    }),
    asClient("about", "visitor", async (c) => {
      await open(c.page, "/about-us", "About Dentini");
      await c.shot();
    }),
    asClient("find-a-dentist", "visitor", async (c) => {
      await open(
        c.page,
        "/doctors?city=Nowhereville",
        /No dentist matches this search/,
      );
      await c.shot("empty");
      await open(c.page, "/doctors", /dentists? found/);
      await c.shot("results");
    }),
    asClient("doctor-page", "visitor", async (c) => {
      await open(c.page, `/doctors/${D.slug}`, "Book an appointment");
      await expect(
        bookingCard(c.page).getByRole("group", {
          name: "Days with a free time",
        }),
      ).toBeVisible({ timeout: 30_000 });
      await c.shot("default");
      await bookingCard(c.page)
        .getByRole("group", { name: "Reason for the visit" })
        .getByRole("radio", { name: /Check-up and cleaning/ })
        .check();
      const times = await pickDay(c.page, bookingPicker);
      await c.shot("day-picked");
      await times.getByRole("button").first().click();
      await visible(c.page, /You picked/);
      await c.shot("time-picked");
    }),
    asClient("doctor-page", "patient", async (c) => {
      await open(c.page, `/doctors/${D.slug}`, "Book an appointment");
      const times = await pickDay(c.page, bookingPicker);
      await times.getByRole("button").first().click();
      await visible(c.page, /You picked/);
      await c.shot("time-picked-signed-in");
    }),
    asClient("doctor-not-found", "visitor", async (c) => {
      await open(c.page, "/doctors/nobody-by-this-name", "Doctor not found");
      await c.shot("not-found");
    }),
    asClient("not-found", "visitor", async (c) => {
      await c.page.goto("/this-page-does-not-exist", {
        waitUntil: "domcontentloaded",
      });
      await c.page.waitForTimeout(500);
      await c.shot("unknown-address");
    }),
    asClient("not-found", "patient", async (c) => {
      await open(c.page, "/this-page-does-not-exist", "Page not found");
      await c.shot("signed-in");
    }),
    asClient("sign-up", "visitor", async (c) => {
      const account = {
        username: "new-patient",
        email: "new.patient@example.test",
        password: "Short1!",
      };
      await open(c.page, "/sign-up", "Who are you?");
      await c.shot("choice");
      await c.page.getByRole("button", { name: /I am a patient/ }).click();
      await expect(
        c.page.getByRole("button", { name: "Create account" }),
      ).toBeVisible();
      await c.shot("patient-form");
      await c.page.getByRole("button", { name: "Create account" }).click();
      await visible(c.page, /required/i);
      await c.shot("patient-form-errors");
      await fillAccountFields(c.page, { ...account, password: "weak" });
      await c.page
        .getByRole("textbox", { name: "Confirm password" })
        .fill("different");
      await c.page.getByRole("button", { name: "Create account" }).click();
      await c.page.waitForTimeout(500);
      await c.shot("patient-form-password-errors");
      // An address that already has an account: said under its field.
      await fillAccountFields(c.page, {
        username: `taken-${uniqueId().slice(-6)}`,
        email: seed.patient.email,
        password: "Strong-Password-1!",
      });
      await c.page.getByRole("button", { name: "Create account" }).click();
      await visible(c.page, "This email address already has an account.");
      await c.shot("patient-form-email-in-use");

      await open(c.page, "/sign-up", "Who are you?");
      await c.page.getByRole("button", { name: /I am a dentist/ }).click();
      await expect(
        c.page.getByRole("textbox", { name: "Practice name" }),
      ).toBeVisible();
      await c.shot("dentist-form");
      await c.page.getByRole("button", { name: "Create account" }).click();
      await visible(c.page, /required/i);
      await c.shot("dentist-form-errors");
    }),
    asClient("login", "visitor", async (c) => {
      await open(c.page, "/login", "Welcome back");
      await c.shot("default");
      await c.page.getByRole("button", { name: "Sign in" }).click();
      await visible(c.page, /required/i);
      await c.shot("errors");
      await fillLoginForm(
        c.page,
        `nobody-${uniqueId()}@example.test`,
        "Not-The-Password-1!",
      );
      await c.page.getByRole("button", { name: "Sign in" }).click();
      await visible(c.page, "The email address or password is not correct.");
      await c.shot("wrong-details");
    }),
    asClient("forgot-password", "visitor", async (c) => {
      await open(c.page, "/forgot-password", "Forgot your password?");
      await c.shot("default");
      await c.page
        .getByRole("textbox", { name: "Email address" })
        .fill(c.ephemerals.fresh.email);
      await c.page
        .getByRole("button", { name: "Send me a reset link" })
        .click();
      await visible(c.page, "If an account uses this address");
      await c.shot("check-your-inbox");
    }),
    asClient("reset-password", "visitor", async (c) => {
      await open(c.page, "/reset-password", "Open the link from your email");
      await c.shot("no-link");
      // The reset email of the forgot-password screen above (same account).
      const mail = await waitForMessage(c.ephemerals.fresh.email, {
        subject: /Reset your Dentini password/,
      });
      await open(c.page, resetPasswordPath(mail), "Choose a new password");
      await c.shot("form");
      await c.page.getByLabel(/^New password/).fill("weak");
      await c.page.getByLabel(/^Repeat new password/).fill("not-the-same");
      await c.page.getByRole("button", { name: "Set new password" }).click();
      await c.page.waitForTimeout(600);
      await c.shot("form-errors");
    }),
    asClient("confirm-email", "mailuser", async (c) => {
      await open(c.page, "/confirm-email", "Check your inbox");
      await c.shot("check-your-inbox");
      const mail = await waitForMessage(c.ephemerals.mailuser.email, {
        subject: /Confirm your email address/,
      });
      await open(c.page, confirmationPath(mail), "Confirm this email address");
      await c.shot("confirm");
      await c.page
        .getByRole("button", { name: "Confirm this email address" })
        .click();
      await visible(c.page, "Your email address is confirmed");
      await c.shot("confirmed");
      await open(c.page, confirmationPath(mail), "Confirm this email address");
      await c.page
        .getByRole("button", { name: "Confirm this email address" })
        .click();
      await visible(c.page, /does not work any more/);
      await c.shot("link-used");
    }),
    asClient("profile", "fresh", async (c) => {
      await open(c.page, "/profile", "Your profile");
      await c.shot("default");
      await c.page
        .getByRole("textbox", { name: "New email address" })
        .fill(`changed-${uniqueId()}@example.test`);
      await c.page.getByLabel("Current password").fill("not-the-password");
      await c.page
        .getByRole("button", { name: "Change email address" })
        .click();
      await visible(c.page, "The current password is not correct");
      await c.shot("email-change-error");
      await c.page.getByLabel("Current password").fill(c.me!.password);
      await c.page
        .getByRole("button", { name: "Change email address" })
        .click();
      await visible(c.page, /Waiting for confirmation/);
      await c.shot("email-change-pending");
      await c.page.getByRole("button", { name: "Sign out everywhere" }).click();
      await expect(
        c.page.getByRole("alertdialog", { name: "Sign out everywhere?" }),
      ).toBeVisible();
      await c.shot("sign-out-everywhere-question");
      await keepIt(c.page);
    }),
    asClient("profile", "patient", async (c) => {
      await open(c.page, "/profile", "Your profile");
      await c.shot("filled-in");
    }),
    asClient("my-appointments", "patient", async (c) => {
      await open(c.page, "/appointments", "My appointments");
      await visible(c.page, "From your record at this practice");
      await c.shot("default");
      await c.page
        .getByRole("button", { name: "Cancel appointment" })
        .first()
        .click();
      await c.page
        .getByRole("alertdialog", { name: "Cancel this appointment?" })
        .waitFor();
      await c.shot("cancel-question");
      await keepIt(c.page);
      await c.page
        .getByRole("button", { name: "Remove my connection to this practice" })
        .click();
      await c.page
        .getByRole("alertdialog", { name: "Remove the connection?" })
        .waitFor();
      await c.shot("connection-question");
      await keepIt(c.page);
    }),
    asClient("my-appointments", "fresh", async (c) => {
      await open(c.page, "/appointments", "You have no appointments yet.");
      await c.shot("empty");
    }),
    asClient("booking", "booker", async (c) => {
      await open(c.page, bookUrl(c.ephemerals.index), "Confirm your booking");
      await c.shot("confirm");
      await c.page
        .getByLabel("Note for the practice (optional)")
        .fill("First visit, I would like a gentle cleaning.");
      await c.page.getByRole("button", { name: "Confirm booking" }).click();
      await visible(c.page, "Your appointment is booked");
      await c.shot("booked");
      // A time another patient has taken (Omar's, two days ahead).
      await open(
        c.page,
        `/book?doctor=${D.slug}&act=${D.acts.checkup._id}&at=${encodeURIComponent(tunisInstant(2, "10:00"))}`,
        "Confirm your booking",
      );
      await c.page.getByRole("button", { name: "Confirm booking" }).click();
      await visible(c.page, "This time is no longer available");
      await c.shot("time-taken");
      await open(c.page, "/book", "This booking link is not valid");
      await c.shot("link-not-valid");
      // A reason the dentist does not offer online.
      await open(
        c.page,
        `/book?doctor=${D.slug}&act=${D.acts.root._id}&at=${encodeURIComponent(tunisInstant(5, "11:00"))}`,
        /not available any more/,
      );
      await c.shot("booking-gone");
    }),
    asClient("application", "fresh", async (c) => {
      await open(c.page, "/application", "Apply as a dentist");
      await c.shot("form");
      await c.page.getByRole("button", { name: "Send application" }).click();
      await visible(c.page, /required/i);
      await c.shot("form-errors");
    }),
    asClient("application", "unconfirmedPatient", async (c) => {
      await open(
        c.page,
        "/application",
        /Before you can send your application/,
      );
      await c.shot("form-address-not-confirmed");
    }),
    asClient("application", "pending", async (c) => {
      await open(c.page, "/application", "Your application is under review");
      await c.shot("under-review");
    }),
    asClient("application", "rejected", async (c) => {
      await open(c.page, "/application", "Your application was rejected");
      await c.shot("rejected");
    }),
    asClient("application", "doctor", async (c) => {
      await open(c.page, "/application", "Your application was approved");
      await c.shot("approved");
    }),
    asClient("navbar", "patient", async (c) => {
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page);
      await c.shot("patient-menu-open", { viewport: true });
    }),
    asClient("navbar", "pending", async (c) => {
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page);
      await c.shot("applicant-menu-open", { viewport: true });
    }),
    asClient("navbar", "doctor", async (c) => {
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page);
      await c.shot("dentist-menu-open", { viewport: true });
    }),
    asClient("navbar", "admin", async (c) => {
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page);
      await c.shot("admin-menu-open", { viewport: true });
    }),
    asClient("notice", "unconfirmedPatient", async (c) => {
      await open(c.page, "/appointments", "Please confirm your email address");
      await c.shot("confirm-your-email");
      await openUserMenu(c.page);
      await c.shot("user-menu-open-over-notice", { viewport: true });
    }),

    // ============================================================= dashboard
    asDashboard("login", "visitor", async (c) => {
      await open(c.page, `${DASH}/login`, "Welcome back");
      await c.shot("default");
      await fillLoginForm(
        c.page,
        `nobody-${uniqueId()}@example.test`,
        "Not-The-Password-1!",
      );
      await c.page.getByRole("button", { name: "Sign in" }).click();
      await visible(c.page, "Invalid email or password");
      await c.shot("wrong-details");
    }),
    asDashboard("home", "visitor", async (c) => {
      await open(c.page, `${DASH}/`, "Sign in to continue");
      await c.shot("signed-out");
    }),
    asDashboard("waiting-for-access", "patient", async (c) => {
      await open(c.page, `${DASH}/`, "Waiting for access");
      await c.shot("default");
      await openUserMenu(c.page);
      await c.shot("user-menu-open", { viewport: true });
    }),
    asDashboard("waiting-for-access", "unconfirmedPatient", async (c) => {
      await open(c.page, `${DASH}/`, "Please confirm your email address");
      await c.shot("confirm-your-email");
      await openUserMenu(c.page);
      await c.shot("user-menu-open-over-notice", { viewport: true });
    }),
    asDashboard("home", "unconfirmedDoctor", async (c) => {
      await open(c.page, `${DASH}/`, "Please confirm your email address");
      await c.shot("confirm-your-email");
      await openUserMenu(c.page);
      await c.shot("user-menu-open-over-notice", { viewport: true });
    }),
    asDashboard("home", "doctor", async (c) => {
      await open(c.page, `${DASH}/`, "Online bookings waiting to be linked");
      await visible(c.page, "Today", { exact: true });
      await c.shot("today");
      await openUserMenu(c.page);
      await c.shot("user-menu-open", { viewport: true });
    }),
    asDashboard("home", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/`, "No appointments today.");
      await c.shot("nothing-today");
    }),
    // The clinic menu: a drawer opened by the menu button on a phone; on a
    // desktop the sidebar is always there (the same picture as the page).
    asDashboard("drawer", "doctor", async (c) => {
      await open(c.page, `${DASH}/patients`, "Salma Dridi");
      if (isPhone(c.page)) await openDrawer(c.page);
      await c.shot("open", { viewport: true });
    }),
    asDashboard("drawer", "admin", async (c) => {
      await open(c.page, `${DASH}/practices`, D.practiceName);
      if (isPhone(c.page)) await openDrawer(c.page);
      await c.shot("open-administrator", { viewport: true });
    }),
    asDashboard("home", "admin", async (c) => {
      await open(c.page, `${DASH}/`, "Today", { exact: true });
      await c.page.waitForTimeout(500);
      await c.shot("admin");
    }),
    asDashboard("not-found", "doctor", async (c) => {
      await c.page.goto(`${DASH}/this-page-does-not-exist`, {
        waitUntil: "domcontentloaded",
      });
      await c.page.waitForTimeout(800);
      await c.shot("unknown-address");
    }),
    asDashboard("about", "doctor", async (c) => {
      await open(c.page, `${DASH}/about-us`, "What this application manages");
      await c.shot();
    }),
    // ---- patients
    asDashboard("patients", "doctor", async (c) => {
      await open(c.page, `${DASH}/patients`, "Salma Dridi");
      await c.shot("list");
      // A destructive confirmation: the red action names what it does.
      const salma = isPhone(c.page)
        ? c.page.getByRole("listitem").filter({ hasText: "Salma Dridi" })
        : c.page.getByRole("row").filter({ hasText: "Salma Dridi" });
      await salma
        .getByRole("button", { name: /Archive/ })
        .first()
        .click();
      await expect(c.page.getByRole("alertdialog")).toBeVisible();
      await c.shot("archive-question");
      await keepIt(c.page);
      await c.page.getByRole("switch", { name: "Show archived" }).check();
      await visible(c.page, "Hatem Cherif");
      await c.shot("archived-shown");
      await c.page.getByRole("switch", { name: "Show archived" }).uncheck();
      await c.page
        .getByRole("searchbox", { name: "Search patients" })
        .fill("zzzz-nobody");
      await visible(c.page, 'Nothing matches "zzzz-nobody".');
      await c.shot("search-no-match");
    }),
    asDashboard("patients", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/patients`, "No patients yet.");
      await c.shot("empty");
    }),
    asDashboard("patient-form", "doctor", async (c) => {
      await open(c.page, `${DASH}/patients/add`, "Save patient");
      await c.shot("add");
      await c.page.getByRole("button", { name: "Save patient" }).click();
      await visible(c.page, "Full name is required");
      await c.shot("add-errors");
      await open(
        c.page,
        `${DASH}/patients/add?startsAt=${encodeURIComponent(tunisInstant(2, "16:00"))}`,
        /Opened from the calendar/,
      );
      await c.shot("add-from-calendar");
      await open(
        c.page,
        `${DASH}/patients/edit/${D.patients.leila._id}`,
        "Edit patient",
      );
      await expect(
        c.page.getByRole("textbox", { name: "Full name" }),
      ).toHaveValue("Leila Trabelsi");
      await c.shot("edit");
      await c.page.getByRole("textbox", { name: "Full name" }).fill("");
      await c.page.getByRole("button", { name: "Save patient" }).click();
      await visible(c.page, "Full name is required");
      await c.shot("edit-errors");
    }),
    asDashboard("patient-appointments", "doctor", async (c) => {
      const base = `${DASH}/patients/${D.patients.leila._id}/medical-histories`;
      // The notes are no longer a column: wait for the filling's tooth line.
      await open(c.page, base, "Tooth 26");
      await c.shot("list");
      await c.page
        .getByRole("button", { name: /Delete/ })
        .first()
        .click();
      await expect(c.page.getByRole("alertdialog")).toBeVisible();
      await c.shot("delete-question");
      await keepIt(c.page);
      await open(
        c.page,
        `${DASH}/patients/${D.patients.karim._id}/medical-histories`,
        "Root canal treatment",
      );
      await c.shot("one-row");
      await open(
        c.page,
        `${DASH}/patients/${D.patients.nour._id}/medical-histories`,
        "No appointments for this patient yet.",
      );
      await c.shot("empty");
    }),
    asDashboard("patient-appointments", "doctor", async (c) => {
      await open(
        c.page,
        `${DASH}/patients/${D.patients.hatem._id}/medical-histories`,
        "Archived patient",
      );
      await c.shot("archived-patient");
    }),
    asDashboard("appointment-form", "doctor", async (c) => {
      const patient = D.patients.leila;
      const base = `${DASH}/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments`;
      await open(c.page, `${base}/add`, "Save appointment");
      await c.shot("add");
      await c.page.getByRole("button", { name: "Save appointment" }).click();
      await visible(c.page, "Add at least one medical procedure");
      await c.shot("add-errors");
      await c.page
        .getByRole("button", { name: "Add medical procedure" })
        .click();
      await c.page
        .getByRole("combobox", { name: "Medical act 1" })
        .selectOption({ index: 1 });
      await c.page
        .getByRole("textbox", { name: "Affected teeth 1" })
        .fill("11, 12");
      await c.shot("add-with-procedure");
      await open(
        c.page,
        `${base}/edit/${D.appointments["leila-done"]._id}`,
        "Edit appointment",
      );
      await expect(
        c.page.getByRole("combobox", { name: "Medical act 1" }),
      ).toBeVisible();
      await c.shot("edit");
    }),
    // ---- acts
    asDashboard("acts", "doctor", async (c) => {
      await open(c.page, `${DASH}/acts`, "Root canal treatment");
      await c.shot("list");
      await c.page.getByRole("switch", { name: "Show archived" }).check();
      await visible(c.page, "Fluoride varnish (old price list)");
      await c.shot("archived-shown");
      await c.page
        .getByRole("button", { name: /Restore/ })
        .first()
        .click();
      await expect(c.page.getByRole("alertdialog")).toBeVisible();
      await c.shot("restore-question");
      await keepIt(c.page);
    }),
    asDashboard("acts", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/acts`, "No acts yet.");
      await c.shot("empty");
    }),
    asDashboard("act-form", "doctor", async (c) => {
      await open(c.page, `${DASH}/acts/add`, "Save act");
      await c.shot("add");
      await c.page.getByRole("button", { name: "Save act" }).click();
      await visible(c.page, "Duration is required");
      await c.shot("add-errors");
      await open(c.page, `${DASH}/acts/edit/${D.acts.filling._id}`, "Save act");
      await expect(
        c.page.getByRole("textbox", { name: "Procedure name" }),
      ).toHaveValue("Filling");
      await c.shot("edit");
    }),
    // ---- online bookings
    asDashboard("online-bookings", "doctor", async (c) => {
      await open(c.page, `${DASH}/online-bookings`, "Omar Zouari");
      await c.shot("list");
      await c.page
        .getByRole("button", { name: "Link Salma Dridi to a patient" })
        .first()
        .click();
      const dialog = c.page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("region", { name: "Possible matches" }),
      ).toBeVisible();
      await c.shot("link-dialog-with-match");
      await c.page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await c.page
        .getByRole("button", { name: "Link Omar Zouari to a patient" })
        .first()
        .click();
      await expect(dialog).toBeVisible();
      await c.page.waitForTimeout(800);
      await c.shot("link-dialog-no-match");
    }),
    asDashboard("online-bookings", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/online-bookings`, "Online bookings");
      await c.page.waitForTimeout(800);
      await c.shot("empty");
    }),
    // ---- calendar
    asDashboard("calendar", "doctor", async (c) => {
      await open(
        c.page,
        `${DASH}/calendar?view=week&date=${calendar}`,
        "Calendar",
      );
      await expect(actionableBlock(c.page, "Nadia")).toBeVisible();
      await c.shot("week");
      await c.page
        .getByRole("switch", { name: "Show cancelled" })
        .filter({ visible: true })
        .first()
        .check();
      await c.page.waitForTimeout(400);
      await c.shot("week-with-cancelled");
      await open(
        c.page,
        `${DASH}/calendar?view=week&date=${closed}`,
        /^Closed/,
      );
      await c.shot("week-with-closed-day");
      await open(
        c.page,
        `${DASH}/calendar?view=day&date=${calendar}`,
        "Calendar",
      );
      await expect(actionableBlock(c.page, "Nadia")).toBeVisible();
      await c.shot("day");
      await actionableBlock(c.page, "Nadia").click();
      await expect(
        c.page.getByRole("dialog", { name: "Appointment" }),
      ).toBeVisible();
      await c.shot("details-dialog");
      await c.page.keyboard.press("Escape");
      await expect(c.page.getByRole("dialog")).toHaveCount(0);
      // The day's last free time: a half-hour slot on desktop, the afternoon's
      // whole free stretch (from 15:00) in the phone's agenda.
      await c.page
        .getByRole("button", {
          name: new RegExp(
            `^New appointment, ${dayName(calendar)}.* at 1[56]:[03]0`,
          ),
        })
        .filter({ visible: true })
        .last()
        .click();
      const picker = c.page.getByRole("dialog", { name: "New appointment" });
      await expect(picker).toBeVisible();
      await c.shot("new-appointment-dialog");
      await picker.getByRole("searchbox").fill("Leila");
      await picker.getByRole("button", { name: "Search", exact: true }).click();
      await expect(
        picker.getByRole("button", { name: "Choose Leila Trabelsi" }),
      ).toBeVisible();
      await c.shot("patient-picker-dialog");
      await picker.getByRole("searchbox").fill("Nobody Byname");
      await picker.getByRole("button", { name: "Search", exact: true }).click();
      await expect(picker.getByText("No patient found.")).toBeVisible();
      await c.shot("patient-picker-no-match");
    }),
    asDashboard("calendar", "newDoctor", async (c) => {
      await open(
        c.page,
        `${DASH}/calendar?view=week&date=${calendar}`,
        /no working hours/,
      );
      await c.shot("empty-week");
    }),
    // ---- practice, profile, hours, settings
    asDashboard("practice", "doctor", async (c) => {
      await open(c.page, `${DASH}/practice`, "Save practice");
      await expect(
        c.page.getByRole("textbox", { name: "Practice name" }),
      ).toHaveValue(D.practiceName);
      await c.shot("default");
    }),
    asDashboard("public-profile", "doctor", async (c) => {
      await open(c.page, `${DASH}/public-profile`, "Save profile");
      await expect(
        c.page.getByRole("textbox", { name: "Display name" }),
      ).toHaveValue(D.displayName);
      await c.shot("listed");
    }),
    asDashboard("public-profile", "newDoctor", async (c) => {
      await open(
        c.page,
        `${DASH}/public-profile`,
        "Create your public profile",
      );
      await c.shot("new");
    }),
    asDashboard("working-hours", "doctor", async (c) => {
      await open(c.page, `${DASH}/working-hours`, "Training day");
      await c.shot("default");
      await c.page
        .getByRole("button", { name: /^Remove the closed period / })
        .first()
        .click();
      await expect(c.page.getByRole("alertdialog")).toBeVisible();
      await c.shot("remove-closed-day-question");
      await keepIt(c.page);
    }),
    asDashboard("working-hours", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/working-hours`, "No closed days.");
      await c.shot("empty");
    }),
    asDashboard("booking-settings", "doctor", async (c) => {
      await open(
        c.page,
        `${DASH}/booking-settings`,
        "These settings apply to every doctor",
      );
      await c.shot("default");
      await c.page.getByRole("button", { name: "Save settings" }).click();
      await visible(c.page, "Booking settings saved");
      await c.shot("success-toast", { toast: true });
    }),
    asDashboard("act-form", "doctor", async (c) => {
      await open(c.page, `${DASH}/acts/add`, "Save act");
      await c.page
        .getByRole("textbox", { name: "Procedure name" })
        .fill("Filling");
      await c.page
        .getByRole("textbox", { name: "Procedure description" })
        .fill("Removal of decay and a tooth-coloured composite filling.");
      await c.page
        .getByRole("spinbutton", { name: "Procedure cost" })
        .fill("10");
      await c.page
        .getByRole("spinbutton", { name: "Duration (minutes)" })
        .fill("30");
      await c.page.getByRole("button", { name: "Save act" }).click();
      await visible(
        c.page,
        "An act with this name already exists. Choose another name.",
      );
      await c.shot("name-taken");
    }),
    // ---- administrator
    asDashboard("applications", "admin", async (c) => {
      await open(c.page, `${DASH}/applications`, seed.pending.practiceName);
      await c.shot("pending");
      await c.page
        .getByRole("combobox", { name: "Status" })
        .filter({ visible: true })
        .first()
        .selectOption({ label: "All" });
      await visible(c.page, seed.rejected.practiceName);
      await c.shot("all-statuses");
    }),
    asDashboard("application", "admin", async (c) => {
      await open(
        c.page,
        `${DASH}/applications/${seed.pending.applicationId}`,
        seed.pending.practiceName,
      );
      await c.shot("pending");
      // A plain (not destructive) confirmation: the action in the primary colour.
      await c.page.getByRole("button", { name: "Approve" }).click();
      await expect(
        c.page.getByRole("alertdialog", { name: "Approve this application?" }),
      ).toBeVisible();
      await c.shot("approve-question");
      await keepIt(c.page);
      await c.page.getByRole("button", { name: "Reject" }).click();
      const reject = c.page.getByRole("dialog", {
        name: "Reject this application?",
      });
      await expect(reject).toBeVisible();
      await c.shot("reject-dialog");
      await reject.getByRole("button", { name: "Reject" }).click();
      await c.page.waitForTimeout(400);
      await c.shot("reject-dialog-errors");
      await reject.getByRole("button", { name: "Cancel" }).click();
      await expect(reject).toHaveCount(0);
      await open(
        c.page,
        `${DASH}/applications/${seed.rejected.applicationId}`,
        seed.rejected.reason,
      );
      await c.shot("rejected");
      await open(
        c.page,
        `${DASH}/applications/${D.applicationId}`,
        D.practiceName,
      );
      await c.shot("approved");
    }),
    asDashboard("practices", "admin", async (c) => {
      await open(c.page, `${DASH}/practices`, D.practiceName);
      await c.shot("list");
      await c.page
        .getByRole("button", { name: `Suspend ${seed.newDoctor.practiceName}` })
        .first()
        .click();
      await expect(c.page.getByRole("alertdialog")).toBeVisible();
      await c.shot("suspend-question");
      await keepIt(c.page);
    }),
  ];
};
