/**
 * Working hours and free slots (build step 5a), through the gateway: a
 * doctor of its own new practice sets working hours, a closed day, marks an
 * act bookable online and switches online booking on, all in the dashboard.
 * The public slots route (no token) then offers times inside those hours and
 * none on the closed day. After an administrator suspends the practice both
 * public booking routes answer 404; after reactivation they answer again.
 *
 * The practice is made for this test (an application approved through the
 * API), so suspending it touches no other test. The practice keeps the
 * default time zone, Africa/Tunis (UTC+1 all year, also the browser's).
 */
import { Api, decodeToken } from "./support/api";
import { newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { rowWith, searchList, toast } from "./support/ui";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(
    new Date(Date.now() + offset * DAY)
  );

/** 09:00 to 12:00 in Tunis is 08:00 to 11:00 UTC: a 30-minute act starts six times. */
const morningSlots = (date: string) =>
  ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30"].map((time) => `${date}T${time}:00.000Z`);

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

test("a doctor's hours become public free slots, closed days and suspension included", async ({
  page,
  admin,
  signIn,
}) => {
  // Two days ahead is past the default two hours of notice; the next day is closed.
  const open = tunisDate(2);
  const closed = tunisDate(3);
  const reopened = tunisDate(4);
  const actName = `Check-up ${uniqueWord()}`;

  const { token, practiceId, doctorId, actId } = await test.step(
    "set-up: a doctor of its own new practice, with one act",
    async () => {
      const account = newAccount("hours-doctor");
      const anonymous = await Api.create();
      const { token: signUpToken } = await anonymous.signUp(account);
      const applicant = await Api.create(signUpToken);
      const application = await applicant.apply({
        practiceName: `Clinique ${uniqueWord()}`,
        address: { city: `Ville${uniqueWord()}` },
        phoneNumber: "+216 71 234 567",
        licenceNumber: "TN-E2E-HOURS",
      });
      const approved = await admin.approveApplication(application._id);
      expect(approved).toMatchObject({ status: "APPROVED", roleGranted: true });
      const doctorToken = await anonymous.login(account.email, account.password);
      const doctorApi = await Api.create(doctorToken);
      const act = await doctorApi.createAct({
        name: actName,
        description: "A routine check of the teeth and gums.",
        price: 40,
      });
      await Promise.all([anonymous.dispose(), applicant.dispose(), doctorApi.dispose()]);
      return {
        token: doctorToken,
        practiceId: approved.practiceId!,
        doctorId: decodeToken(doctorToken).userId,
        actId: act._id,
      };
    }
  );

  await test.step("the doctor sets 09:00 to 12:00 on every day and closes one day", async () => {
    await signIn(token);
    await page.goto("/dashboard/");
    await page.getByRole("link", { name: "Working hours", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/working-hours$/);
    await expect(page.getByRole("heading", { name: "Working hours", level: 1 })).toBeVisible();
    await expect(page.getByRole("group", { name: "Weekly hours" })).toBeVisible();

    for (const day of WEEKDAYS)
      await page.getByRole("button", { name: `Add a range on ${day}` }).click();
    await expect(page.getByRole("textbox", { name: "Sunday, range 1, start" })).toHaveValue("09:00");
    await expect(page.getByRole("textbox", { name: "Sunday, range 1, end" })).toHaveValue("12:00");
    await page.getByRole("button", { name: "Save working hours" }).click();
    await expect(toast(page, "Working hours saved")).toBeVisible();

    await page.getByLabel("First day").fill(closed);
    await page.getByLabel("Last day").fill(closed);
    await page.getByRole("textbox", { name: /^Reason/ }).fill("Training day");
    await page.getByRole("button", { name: "Add closed period" }).click();
    await expect(toast(page, "Closed period added")).toBeVisible();
    const closedDays = page.getByRole("list", { name: "Closed days" });
    await expect(closedDays.getByText("Training day", { exact: true })).toBeVisible();
    await expect(
      closedDays.getByRole("button", { name: new RegExp(`^Remove the closed period \\w{3} ${Number(closed.slice(8, 10))} `) })
    ).toBeVisible();
  });

  await test.step("the doctor marks the act bookable online", async () => {
    // Through the list, as a user does: the form goes back one page after
    // saving, which must stay inside the dashboard for the toast to show.
    await page.goto("/dashboard/acts");
    await expect(page.getByRole("heading", { name: "Acts", exact: true })).toBeVisible();
    await searchList(page, actName);
    await rowWith(page, actName).getByRole("link", { name: "Edit" }).click();
    await expect(page).toHaveURL(new RegExp(`/dashboard/acts/edit/${actId}$`));
    await expect(page.getByLabel(/Duration \(minutes\)/)).toHaveValue("30");
    await page.getByRole("switch", { name: "Bookable online" }).check();
    await page.getByRole("button", { name: "Save act" }).click();
    await expect(toast(page, "Successfully updated the act")).toBeVisible();
  });

  const anonymous = await Api.create();

  await test.step("before online booking is switched on, the public routes answer 404", async () => {
    expect((await anonymous.publicBookingInfo(doctorId)).status()).toBe(404);
  });

  await test.step("the doctor switches online booking on", async () => {
    await page.getByRole("link", { name: "Booking settings", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/booking-settings$/);
    await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveValue(TIME_ZONE);
    // The act decides the start times: the practice has no slot length to set.
    await expect(page.getByText("Slot length")).toHaveCount(0);
    await page.getByRole("switch", { name: "Online booking" }).check();
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(toast(page, "Booking settings saved")).toBeVisible();
  });

  const expectSlots = async () => {
    const info = await anonymous.publicBookingInfo(doctorId);
    expect(info.status()).toBe(200);
    expect(await info.json()).toEqual({
      timezone: TIME_ZONE,
      horizonDays: 60,
      acts: [{ id: actId, name: actName, durationMinutes: 30, price: 40 }],
    });
    const response = await anonymous.publicSlots(doctorId, { actId, from: open, days: 3 });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual(["slots", "timezone"]);
    expect(body).toEqual({
      timezone: TIME_ZONE,
      slots: [...morningSlots(open), ...morningSlots(reopened)],
    });
    expect(JSON.stringify(body)).not.toContain("Training day");
  };

  await test.step("the public slots are inside the hours, and none on the closed day", expectSlots);

  await test.step("after the administrator suspends the practice, both routes answer 404", async () => {
    await admin.setPracticeStatus(practiceId, "SUSPENDED");
    for (const response of [
      await anonymous.publicBookingInfo(doctorId),
      await anonymous.publicSlots(doctorId, { actId, from: open, days: 3 }),
    ]) {
      expect(response.status()).toBe(404);
      expect((await response.json()).message).toBe("Booking not available");
    }
  });

  await test.step("after reactivation the routes answer again", async () => {
    await admin.setPracticeStatus(practiceId, "ACTIVE");
    await expectSlots();
  });

  await anonymous.dispose();
});
