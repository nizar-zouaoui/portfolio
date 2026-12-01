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

const openUserMenu = async (page: Page, me: Persona) => {
  await page
    .getByRole("button", { name: me.username, exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Sign out" }).first(),
  ).toBeVisible();
};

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

const open = async (page: Page, path: string, ready?: string | RegExp) => {
  // A link that differs from the current address by its fragment only does not reload the page.
  if (path.includes("#")) await page.goto("about:blank");
  await page.goto(path, { waitUntil: "domcontentloaded" });
  if (ready) await visible(page, ready);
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

export const buildScreens = (seed: Seed): Screen[] => {
  const D = seed.doctor;
  const { calendar, closed } = seed.days;
  const bookUrl = (k: number) =>
    `/book?doctor=${D.slug}&act=${D.acts.checkup._id}&at=${encodeURIComponent(tunisInstant(5, "11:00", k * 30))}`;
  const actionableBlock = (page: Page, patient: string) =>
    page
      .getByRole("button", { name: new RegExp(`^Appointment, .*${patient}`) })
      .first();

  return [
    // =============================================================== client
    asClient("home", "visitor", async (c) => {
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("signed-out");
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
      await c.shot("default");
      const booking = c.page.getByRole("region", {
        name: "Book an appointment",
      });
      await booking.getByLabel(/Check-up and cleaning/).check();
      const times = booking
        .getByRole("group", { name: /Free times on/ })
        .first();
      await expect(times).toBeVisible();
      await c.shot("reason-picked");
      await times.getByRole("button").first().click();
      await visible(c.page, /You picked/);
      await c.shot("time-picked");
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
    asClient("sign-up", "visitor", async (c) => {
      const account = {
        username: "new-patient",
        email: "new.patient@example.test",
        password: "Short1!",
      };
      await open(c.page, "/sign-up", "Who are you?");
      await c.shot("choice");
      await c.page.getByRole("button", { name: "I am a patient" }).click();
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

      await open(c.page, "/sign-up", "Who are you?");
      await c.page.getByRole("button", { name: "I am a dentist" }).click();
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
      await fillLoginForm(
        c.page,
        `nobody-${uniqueId()}@example.test`,
        "Not-The-Password-1!",
      );
      await c.page.getByRole("button", { name: "Sign in" }).click();
      await expect(
        c.page
          .getByRole("alert")
          .or(c.page.getByRole("status"))
          .filter({ hasText: /invalid/i })
          .first(),
      ).toBeVisible();
      await c.shot("error", { toast: true });
      await c.page.waitForTimeout(2600);
      await c.shot("error-after-toast");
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
      await open(c.page, "/reset-password", "Your password");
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
      await c.page.getByRole("button", { name: "Keep it" }).click();
      await c.page
        .getByRole("button", { name: "Remove my connection to this practice" })
        .click();
      await c.page
        .getByRole("alertdialog", { name: "Remove the connection?" })
        .waitFor();
      await c.shot("connection-question");
      await c.page.getByRole("button", { name: "Keep it" }).click();
    }),
    asClient("my-appointments", "fresh", async (c) => {
      await open(c.page, "/appointments", "My appointments");
      await c.page.waitForTimeout(800);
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
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("patient");
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page, c.me!);
      await c.shot("patient-menu-open");
    }),
    asClient("navbar", "doctor", async (c) => {
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("dentist");
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page, c.me!);
      await c.shot("dentist-menu-open");
    }),
    asClient("navbar", "admin", async (c) => {
      await open(c.page, "/", "Welcome to Dentini");
      await c.shot("admin");
      await open(c.page, "/appointments", "My appointments");
      await openUserMenu(c.page, c.me!);
      await c.shot("admin-menu-open");
    }),
    asClient("notice", "unconfirmedPatient", async (c) => {
      await open(c.page, "/appointments", "Please confirm your email address");
      await c.shot("confirm-your-email");
      await openUserMenu(c.page, c.me!);
      await c.shot("user-menu-open-over-notice");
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
      await expect(
        c.page
          .getByRole("alert")
          .or(c.page.getByRole("status"))
          .filter({ hasText: /invalid/i })
          .first(),
      ).toBeVisible();
      await c.shot("error-toast", { toast: true });
    }),
    asDashboard("home", "visitor", async (c) => {
      await open(c.page, `${DASH}/`, "Sign in to continue");
      await c.shot("signed-out");
    }),
    asDashboard("waiting-for-access", "patient", async (c) => {
      await open(c.page, `${DASH}/`, "Waiting for access");
      await c.shot("default");
      await openUserMenu(c.page, c.me!);
      await c.shot("user-menu-open");
    }),
    asDashboard("waiting-for-access", "unconfirmedPatient", async (c) => {
      await open(c.page, `${DASH}/`, "Please confirm your email address");
      await c.shot("confirm-your-email");
      await openUserMenu(c.page, c.me!);
      await c.shot("user-menu-open-over-notice");
    }),
    asDashboard("home", "unconfirmedDoctor", async (c) => {
      await open(c.page, `${DASH}/`, "Please confirm your email address");
      await c.shot("confirm-your-email");
      await openUserMenu(c.page, c.me!);
      await c.shot("user-menu-open-over-notice");
    }),
    asDashboard("home", "doctor", async (c) => {
      await open(c.page, `${DASH}/`, "This workspace is for clinic staff");
      await c.page.waitForTimeout(500);
      await c.shot("doctor");
      await openUserMenu(c.page, c.me!);
      await c.shot("user-menu-open");
    }),
    // The clinic menu: a drawer opened by the menu button on a phone; on a
    // desktop the sidebar is always there (the same picture as the page).
    asDashboard("drawer", "doctor", async (c) => {
      await open(c.page, `${DASH}/patients`, "Salma Dridi");
      const menu = c.page.getByRole("button", { name: "Open the menu" });
      if (await menu.isVisible()) {
        await menu.click();
        await expect(c.page.locator("#dashboard-sidebar")).toBeVisible();
      }
      await c.shot("open", { viewport: true });
    }),
    asDashboard("home", "admin", async (c) => {
      await open(c.page, `${DASH}/`, "This workspace is for clinic staff");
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
      await open(c.page, `${DASH}/patients`, "Patients");
      await visible(c.page, "Salma Dridi");
      await c.shot("list");
      // A destructive confirmation: the red action names what it does.
      await c.page
        .getByRole("row")
        .filter({ hasText: "Salma Dridi" })
        .getByRole("button", { name: "Archive" })
        .click();
      await expect(
        c.page.getByRole("alertdialog", { name: "Archive this patient?" }),
      ).toBeVisible();
      await c.shot("archive-question");
      await c.page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Cancel" })
        .click();
      await expect(c.page.getByRole("alertdialog")).toHaveCount(0);
      await c.page.getByRole("switch", { name: "Show archived" }).check();
      await visible(c.page, "Hatem Cherif");
      await c.shot("archived-shown");
      await c.page.getByRole("switch", { name: "Show archived" }).uncheck();
      await c.page
        .getByRole("searchbox", { name: "Search input" })
        .fill("zzzz-nobody");
      await visible(c.page, 'Nothing matches "zzzz-nobody".');
      await c.shot("search-no-match");
    }),
    asDashboard("patients", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/patients`, "No patients yet.");
      await c.shot("empty");
    }),
    asDashboard("patient-form", "doctor", async (c) => {
      await open(c.page, `${DASH}/patients/add`, "Add patient");
      await c.shot("add");
      await c.page.getByRole("button", { name: "Save patient" }).click();
      await visible(c.page, "Full name is required");
      await c.shot("add-errors");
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
      await open(c.page, base, "Appointments");
      await visible(c.page, "Filling");
      await c.shot("list");
      await open(
        c.page,
        `${DASH}/patients/${D.patients.karim._id}/medical-histories`,
        "Appointments",
      );
      await visible(c.page, "Root canal treatment");
      await c.shot("one-row");
      await open(
        c.page,
        `${DASH}/patients/${D.patients.nour._id}/medical-histories`,
        "Appointments",
      );
      await visible(c.page, "No appointments for this patient yet.");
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
      await open(c.page, `${base}/add`, "New appointment");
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
      await open(c.page, `${DASH}/acts`, "Add act");
      await visible(c.page, "Root canal treatment");
      await c.shot("list");
      await c.page.getByRole("switch", { name: "Show archived" }).check();
      await visible(c.page, "Fluoride varnish");
      await c.shot("archived-shown");
    }),
    asDashboard("acts", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/acts`, "No acts yet.");
      await c.shot("empty");
    }),
    asDashboard("act-form", "doctor", async (c) => {
      await open(c.page, `${DASH}/acts/add`, "Procedure name");
      await c.shot("add");
      await c.page.getByRole("button", { name: "Save act" }).click();
      await visible(c.page, "Duration is required");
      await c.shot("add-errors");
      await open(
        c.page,
        `${DASH}/acts/edit/${D.acts.filling._id}`,
        "Procedure name",
      );
      await expect(
        c.page.getByRole("textbox", { name: "Procedure name" }),
      ).toHaveValue("Filling");
      await c.shot("edit");
    }),
    // ---- online bookings
    asDashboard("online-bookings", "doctor", async (c) => {
      await open(c.page, `${DASH}/online-bookings`, "Online bookings");
      await visible(c.page, "Omar Zouari");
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
      if (await dialog.isVisible().catch(() => false))
        await dialog
          .getByRole("button", { name: /close|cancel/i })
          .first()
          .click();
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
      await c.page.getByRole("switch", { name: "Show cancelled" }).check();
      await c.page.waitForTimeout(400);
      await c.shot("week-with-cancelled");
      await open(
        c.page,
        `${DASH}/calendar?view=week&date=${closed}`,
        "Calendar",
      );
      await expect(
        c.page.getByRole("group", {
          name: new RegExp(`${dayName(closed)}, closed`),
        }),
      ).toBeVisible();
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
      await c.page
        .getByRole("dialog")
        .waitFor({ state: "hidden" })
        .catch(() => undefined);
      if (
        await c.page
          .getByRole("dialog")
          .isVisible()
          .catch(() => false)
      )
        await c.page.getByRole("button", { name: "Close" }).first().click();
      const column = c.page.getByRole("group", { name: dayName(calendar) });
      // The grid starts an hour before the working hours (08:00 here); 16:00 is 480 minutes down.
      await column.click({ position: { x: 20, y: 480 * 1.6 + 1 } });
      const picker = c.page.getByRole("dialog", { name: "New appointment" });
      await expect(picker).toBeVisible();
      await picker.getByRole("searchbox").fill("Leila");
      await picker.getByRole("button", { name: "Search", exact: true }).click();
      await expect(
        picker.getByRole("button", { name: "Choose Leila Trabelsi" }),
      ).toBeVisible();
      await c.shot("patient-picker-dialog");
    }),
    asDashboard("calendar", "newDoctor", async (c) => {
      await open(
        c.page,
        `${DASH}/calendar?view=week&date=${calendar}`,
        "Calendar",
      );
      await visible(c.page, /no working hours/);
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
      await open(c.page, `${DASH}/working-hours`, "Weekly hours");
      await visible(c.page, "Closed days");
      await c.shot("default");
    }),
    asDashboard("working-hours", "newDoctor", async (c) => {
      await open(c.page, `${DASH}/working-hours`, "Weekly hours");
      await c.page.waitForTimeout(600);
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
      await expect(
        c.page
          .getByRole("alert")
          .or(c.page.getByRole("status"))
          .filter({ hasText: /./ })
          .first(),
      ).toBeVisible();
      await c.shot("success-toast", { toast: true });
    }),
    asDashboard("act-form", "doctor", async (c) => {
      await open(c.page, `${DASH}/acts/add`, "Procedure name");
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
      await expect(
        c.page
          .getByRole("alert")
          .or(c.page.getByRole("status"))
          .filter({ hasText: /./ })
          .first(),
      ).toBeVisible();
      await c.shot("error-toast", { toast: true });
    }),
    // ---- administrator
    asDashboard("applications", "admin", async (c) => {
      await open(c.page, `${DASH}/applications`, "Applications");
      await visible(c.page, seed.pending.practiceName);
      await c.shot("pending");
      await c.page
        .getByRole("combobox", { name: "Status" })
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
      await c.page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Cancel" })
        .click();
      await expect(c.page.getByRole("alertdialog")).toHaveCount(0);
      await open(
        c.page,
        `${DASH}/applications/${seed.rejected.applicationId}`,
        seed.rejected.practiceName,
      );
      await visible(c.page, seed.rejected.reason);
      await c.shot("rejected");
      await open(
        c.page,
        `${DASH}/applications/${D.applicationId}`,
        D.practiceName,
      );
      await c.shot("approved");
    }),
    asDashboard("practices", "admin", async (c) => {
      await open(c.page, `${DASH}/practices`, "All practices");
      await visible(c.page, D.practiceName);
      await c.shot("list");
    }),
  ];
};
