/**
 * The dashboard's Calendar page, through the gateway with real pages: a
 * doctor of its own new practice (Tunis time zone, working 09:00 to 12:00
 * every day) has an appointment it entered for a patient record (09:00) and
 * an online booking a patient made (10:00) on the same day, two days ahead.
 *
 * Both appear in the week view and the day view; the Day/Week toggle and
 * Previous, Today and Next change the URL and survive a reload; a click on
 * a block opens its details, whose link leads to the right page (Online
 * bookings for the booking, the edit form for the practice's appointment);
 * a free time's button (11:00) picks the patient, opens the existing
 * New appointment form with that start, and after saving the new
 * appointment is on the calendar. A free time with no patient found offers
 * "Add patient", whose form keeps the start and leads on to the new
 * patient's appointment form with it.
 *
 * Screenshots of the week and the day view are saved with the test's output
 * (calendar-week.png, calendar-day.png).
 */
import { Api, decodeToken } from "./support/api";
import { newAccount, tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { dinars } from "./support/ui";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(Date.now() + offset * DAY));

/** "Wednesday 2 December": how the calendar names a day (its column and the day view's heading). */
const dayName = (date: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  const part = (type: string) => parts.find((entry) => entry.type === type)!.value;
  return `${part("weekday")} ${part("day")} ${part("month")}`;
};

/** "Wed 2 Dec": the short form in a block's name. */
const shortDayName = (date: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  const part = (type: string) => parts.find((entry) => entry.type === type)!.value;
  return `${part("weekday")} ${part("day")} ${part("month")}`;
};

const shiftDate = (date: string, days: number) =>
  new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);

test("the calendar shows the practice's appointments by week and day, opens them, and creates one", async ({
  page,
  admin,
  signIn,
}) => {
  test.setTimeout(120_000);
  const date = tunisDate(2);
  const actName = `Check-up ${uniqueWord()}`;
  const recordName = `Ann ${uniqueWord()}`;
  const bookerName = `Leila ${uniqueWord()}`;

  const { token, patientId, medicalHistoryId, actPrice } = await test.step(
    "set-up: a doctor of its own practice, an appointment it entered and an online booking",
    async () => {
      const account = newAccount("calendar-doctor");
      const anonymous = await Api.create();
      const { token: signUpToken } = await anonymous.signUp(account);
      const applicant = await Api.create(signUpToken);
      const application = await applicant.apply({
        practiceName: `Clinique ${uniqueWord()}`,
        address: { city: `Ville${uniqueWord()}` },
        phoneNumber: "+216 71 234 567",
        licenceNumber: "TN-E2E-CALENDAR",
      });
      await admin.approveApplication(application._id);
      const doctorToken = await anonymous.login(account.email, account.password);
      const doctorApi = await Api.create(doctorToken);
      await doctorApi.saveMyWeek(
        [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "12:00" }))
      );
      await doctorApi.saveBookingSettings({
        timezone: TIME_ZONE,
        horizonDays: 60,
        minNoticeMinutes: 120,
        cancellationDeadlineHours: 24,
        onlineBookingEnabled: true,
      });
      const act = await doctorApi.createAct({
        name: actName,
        description: "A routine check of the teeth and gums.",
        price: 40,
      });
      await doctorApi.updateAct(act._id, { bookableOnline: true, durationMinutes: 30 });

      // The practice's own appointment: 09:00 in Tunis (UTC+1).
      const patient = await doctorApi.createPatient({
        fullName: recordName,
        phoneNumber: tunisianPhone(),
        birthDate: "1985-06-01",
      });
      await doctorApi.createAppointment(patient.medicalHistoryId, {
        startsAt: `${date}T08:00:00.000Z`,
        endsAt: `${date}T08:30:00.000Z`,
        paymentStatus: "PENDING",
        confirmedPrice: 40,
        notes: "Routine check-up visit",
        acts: [{ id: act._id }],
      });

      // An online booking by a patient account: 10:00 in Tunis.
      const booker = newAccount("calendar-patient");
      const { token: bookerToken } = await anonymous.signUp(booker);
      const bookerApi = await Api.create(bookerToken);
      const booked = await bookerApi.post("/medical-histories/bookings", {
        doctorId: decodeToken(doctorToken).userId,
        actId: act._id,
        startsAt: `${date}T09:00:00.000Z`,
        patient: { fullName: bookerName, birthDate: "1990-04-17", phoneNumber: "+216 98 765 432" },
        patientNote: "First visit",
      });
      expect(booked.status(), await booked.text()).toBe(201);

      await Promise.all([anonymous.dispose(), applicant.dispose(), doctorApi.dispose(), bookerApi.dispose()]);
      return {
        token: doctorToken,
        patientId: patient._id,
        medicalHistoryId: patient.medicalHistoryId,
        actPrice: act.price,
      };
    }
  );

  const practiceBlock = page.getByRole("button", {
    name: `${shortDayName(date)}, 09:00 to 09:30, ${recordName}, ${actName}, Booked`,
  });
  const onlineBlock = page.getByRole("button", {
    name: `${shortDayName(date)}, 10:00 to 10:30, ${bookerName}, ${actName}, Booked, booked online`,
  });

  await test.step("the menu leads to the Calendar, which says its time zone", async () => {
    await signIn(token);
    await page.goto("/dashboard/");
    // The sidebar's link (Home's quick actions have one too).
    await page.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name: "Calendar", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/calendar$/);
    await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
    await expect(page.getByText(`Times in ${TIME_ZONE} (the practice's time zone)`)).toBeVisible();
  });

  await test.step("the week view shows both appointments", async () => {
    await page.goto(`/dashboard/calendar?view=week&date=${date}`);
    await expect(page.getByRole("button", { name: "Week", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(practiceBlock).toBeVisible();
    await expect(onlineBlock).toBeVisible();
    await expect(page.getByRole("group", { name: dayName(date) })).toBeVisible();
    // The welcome notice of a page load (2 seconds) is not part of the picture.
    await expect(page.getByText("Welcome to Dentini", { exact: true })).toBeHidden({ timeout: 10_000 });
    await page.screenshot({ path: test.info().outputPath("calendar-week.png"), fullPage: true });
  });

  await test.step("the day view shows both, and survives a reload", async () => {
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=day&date=${date}`));
    const heading = page.getByRole("heading", { name: dayName(date), exact: true });
    await expect(heading).toBeVisible();
    await expect(practiceBlock).toBeVisible();
    await expect(onlineBlock).toBeVisible();
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(page.getByRole("button", { name: "Day", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(onlineBlock).toBeVisible();
    // The welcome notice of a page load (2 seconds) is not part of the picture.
    await expect(page.getByText("Welcome to Dentini", { exact: true })).toBeHidden({ timeout: 10_000 });
    await page.screenshot({ path: test.info().outputPath("calendar-day.png"), fullPage: true });
  });

  await test.step("Next day, Previous day and Today move the shown day", async () => {
    await page.getByRole("button", { name: "Next day", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=day&date=${shiftDate(date, 1)}`));
    await expect(onlineBlock).toHaveCount(0);
    await page.getByRole("button", { name: "Previous day", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`date=${date}`));
    await expect(onlineBlock).toBeVisible();
    await page.getByRole("button", { name: "Today", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`view=day&date=${tunisDate(0)}`));
    await page.reload();
    await expect(page.getByRole("heading", { name: dayName(tunisDate(0)), exact: true })).toBeVisible();
  });

  await test.step("an online booking opens its details, which lead to Online bookings", async () => {
    await page.goto(`/dashboard/calendar?view=day&date=${date}`);
    await onlineBlock.click();
    const dialog = page.getByRole("dialog", { name: "Appointment" });
    await expect(dialog.getByText("First visit")).toBeVisible();
    await expect(dialog.getByText("Booked online by the patient")).toBeVisible();
    await dialog.getByRole("link", { name: "Open in Online bookings" }).click();
    await expect(page).toHaveURL(/\/dashboard\/online-bookings$/);
    await expect(page.getByRole("row").filter({ hasText: bookerName })).toBeVisible();
  });

  await test.step("the practice's appointment opens its details, which lead to its edit form", async () => {
    await page.goto(`/dashboard/calendar?view=day&date=${date}`);
    await practiceBlock.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Appointment" });
    await expect(dialog.getByText("Entered by the practice")).toBeVisible();
    await dialog.getByRole("link", { name: "Edit appointment" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/dashboard/patients/${patientId}/medical-histories/${medicalHistoryId}/appointments/edit/`)
    );
    await expect(page.getByRole("heading", { name: "Edit appointment", exact: true })).toBeVisible();
  });

  await test.step("a free time creates an appointment there for a chosen patient", async () => {
    await page.goto(`/dashboard/calendar?view=day&date=${date}`);
    await expect(onlineBlock).toBeVisible();
    await page.getByRole("button", { name: `New appointment, ${dayName(date)} at 11:00` }).click();
    const dialog = page.getByRole("dialog", { name: "New appointment" });
    await expect(dialog.getByText(/ at 11:00 \(Africa\/Tunis\)\.$/)).toBeVisible();
    await dialog.getByRole("searchbox", { name: "Search the practice's patients by name" }).fill(recordName);
    await dialog.getByRole("button", { name: "Search", exact: true }).click();
    await dialog.getByRole("button", { name: `Choose ${recordName}` }).click();

    await expect(page).toHaveURL(
      new RegExp(`/patients/${patientId}/medical-histories/${medicalHistoryId}/appointments/add\\?startsAt=`)
    );
    await expect(page.getByRole("heading", { name: "New appointment", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Appointment start" })).toHaveValue(`${date}T11:00`);
    await page.getByRole("textbox", { name: "Appointment notes" }).fill("Follow-up from the calendar.");
    await page.getByRole("radio", { name: "Pending" }).check();
    await page.getByRole("button", { name: "Add medical procedure" }).click();
    await page.getByRole("combobox", { name: "Medical act 1" }).selectOption({ label: `${actName} · ${dinars(actPrice)}` });
    await page.getByRole("button", { name: "Save appointment" }).click();

    await expect(page).toHaveURL(new RegExp(`/dashboard/calendar\\?view=day&date=${date}`));
    await expect(
      page.getByRole("button", {
        name: `${shortDayName(date)}, 11:00 to 11:30, ${recordName}, ${actName}, Booked`,
      })
    ).toBeVisible();
    await expect(practiceBlock).toBeVisible();
    await expect(onlineBlock).toBeVisible();
  });

  await test.step("with no patient found, Add patient keeps the start for the new patient's appointment", async () => {
    const newName = `Nadia ${uniqueWord()}`;
    await page.getByRole("button", { name: `New appointment, ${dayName(date)} at 10:30` }).click();
    const dialog = page.getByRole("dialog", { name: "New appointment" });
    await dialog.getByRole("searchbox", { name: "Search the practice's patients by name" }).fill(newName);
    await dialog.getByRole("button", { name: "Search", exact: true }).click();
    await expect(dialog.getByText("No patient found.")).toBeVisible();
    await dialog.getByRole("link", { name: "Add patient" }).click();

    await expect(page).toHaveURL(/\/dashboard\/patients\/add\?startsAt=/);
    await expect(page.getByText(/^Opened from the calendar: .* at 10:30$/)).toBeVisible();
    await page.getByRole("textbox", { name: "Full name" }).fill(newName);
    await page.getByRole("textbox", { name: "Phone number" }).fill(tunisianPhone());
    await page.getByRole("textbox", { name: "Birth date" }).fill("1991-09-09");
    await page.getByRole("button", { name: "Save patient" }).click();

    await expect(page).toHaveURL(/\/medical-histories\/[^/]+\/appointments\/add\?startsAt=/);
    await expect(page.getByRole("heading", { name: "New appointment", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Appointment start" })).toHaveValue(`${date}T10:30`);
  });
});
