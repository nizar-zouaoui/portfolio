/**
 * Online booking (build step 5b), the whole journey through the gateway with
 * real pages: a doctor of its own new practice has working hours, a
 * bookable act, online booking on and a listed public profile (set through
 * the API, the dashboard pages for them are covered by working-hours and
 * doctor-profiles). A new patient opens the doctor's page without a session,
 * picks a reason and a time, signs up from there, comes back to the choice,
 * completes the profile when asked, confirms, and sees the appointment in
 * My appointments with the doctor's name. The public slots stop offering the
 * time; the doctor sees the booking under Online bookings with the
 * patient's name and phone; the patient cancels; the time is offered again
 * and the doctor's list shows the booking cancelled.
 *
 * A second test: two acts of different lengths are offered different start
 * times on the same day (each steps by its own duration), and after one is
 * booked the other is offered back to back with it.
 *
 * The practices are made for these tests; they keep the default time zone,
 * Africa/Tunis (UTC+1 all year).
 */
import { Api, confirmEmailOfAddress, decodeToken } from "./support/api";
import { newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { openAccountMenu, passwordField } from "./support/ui";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(
    new Date(Date.now() + offset * DAY),
  );

/** "2 December": how the doctor page names that day (any weekday, any comma). */
const dayAndMonth = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  }).format(new Date(`${date}T12:00:00Z`));

test("a patient books a free time from the doctor's page, sees it, and cancels it", async ({
  page,
  admin,
  signIn,
  newContext,
  consoleErrors,
}) => {
  // The address is confirmed in the database while the page holds a token
  // from before: the booking is refused once (403, which the browser logs),
  // the session renewed and the booking sent again.
  consoleErrors.allow(/status of 403/);
  // Two days ahead is past the default two hours of notice and within the first week.
  const date = tunisDate(2);
  const startsAt = `${date}T08:00:00.000Z`; // 09:00 in Tunis
  const actName = `Check-up ${uniqueWord()}`;
  const displayName = `Amira ${uniqueWord()}`;
  const practicePhone = "+216 71 234 567";
  const patientName = `Leila ${uniqueWord()}`;
  const patientPhone = "+216 98 765 432";

  const { token, doctorId, slug } =
    await test.step("set-up: a bookable doctor of its own new practice", async () => {
      const account = newAccount("booking-doctor");
      const anonymous = await Api.create();
      const { token: signUpToken } = await anonymous.signUp(account);
      const applicant = await Api.create(signUpToken);
      const application = await applicant.apply({
        practiceName: `Clinique ${uniqueWord()}`,
        address: { city: `Ville${uniqueWord()}` },
        phoneNumber: practicePhone,
        licenceNumber: "TN-E2E-BOOKING",
      });
      const approved = await admin.approveApplication(application._id);
      expect(approved).toMatchObject({ status: "APPROVED", roleGranted: true });
      const doctorToken = await anonymous.login(
        account.email,
        account.password,
      );
      const doctorApi = await Api.create(doctorToken);
      await doctorApi.saveMyWeek(
        [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          startTime: "09:00",
          endTime: "12:00",
        })),
      );
      const act = await doctorApi.createAct({
        name: actName,
        description: "A routine check of the teeth and gums.",
        price: 40,
      });
      await doctorApi.updateAct(act._id, {
        bookableOnline: true,
        durationMinutes: 30,
      });
      await doctorApi.saveBookingSettings({
        timezone: TIME_ZONE,
        horizonDays: 60,
        minNoticeMinutes: 120,
        cancellationDeadlineHours: 24,
        onlineBookingEnabled: true,
      });
      const profile = await doctorApi.saveMyDoctorProfile({
        displayName,
        title: "Dr.",
        isListed: true,
      });
      await Promise.all([
        anonymous.dispose(),
        applicant.dispose(),
        doctorApi.dispose(),
      ]);
      return {
        token: doctorToken,
        doctorId: decodeToken(doctorToken).userId,
        slug: profile.slug,
      };
    });

  const anonymous = await Api.create();
  const publicSlots = async () => {
    const response = await anonymous.publicSlots(doctorId, {
      actId: (await anonymous.publicBookingInfo(doctorId).then((r) => r.json()))
        .acts[0].id,
      from: date,
      days: 1,
    });
    expect(response.status()).toBe(200);
    return (await response.json()).slots as string[];
  };
  expect(await publicSlots()).toContain(startsAt);

  await test.step("a visitor picks a reason and a time on the doctor's page, then signs up", async () => {
    await page.goto(`/doctors/${slug}`);
    await expect(
      page.getByRole("heading", { name: `Dr. ${displayName}`, level: 1 }),
    ).toBeVisible();
    const booking = page.getByRole("region", { name: "Book an appointment" });
    await booking.getByLabel(new RegExp(actName)).check();
    await expect(booking.getByText(/Africa\/Tunis \(GMT\+1\)/)).toBeVisible();
    await booking
      .getByRole("group", {
        name: new RegExp(`Free times on .*${dayAndMonth(date)}`),
      })
      .getByRole("button", { name: "09:00" })
      .click();
    await expect(booking.getByText(/You picked/)).toContainText("09:00");

    await booking.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/sign-up\?next=%2Fbook/);
    const account = newAccount("booking-patient");
    await page.getByRole("button", { name: "I am a patient" }).click();
    await page
      .getByRole("textbox", { name: "Username" })
      .fill(account.username);
    await page
      .getByRole("textbox", { name: "Email address" })
      .fill(account.email);
    await passwordField(page).fill(account.password);
    await page
      .getByRole("textbox", { name: "Confirm password" })
      .fill(account.password);
    await page.getByRole("button", { name: "Create account" }).click();

    // A new account is told to check its inbox, the choice kept. The email
    // round trip is email-confirmation.spec's subject: here the address is
    // confirmed straight in the test database, and the page goes on.
    await expect(page).toHaveURL(/\/confirm-email\?next=%2Fbook/);
    await expect(
      page.getByRole("heading", { name: "Check your inbox" }),
    ).toBeVisible();
    await confirmEmailOfAddress(account.email);
    await page.getByRole("link", { name: "Continue" }).click();
  });

  await test.step("the new account completes its profile when asked and comes back to the choice", async () => {
    await expect(page).toHaveURL(/\/profile\?next=%2Fbook/);
    await expect(page.getByText(/To book, the practice needs/)).toBeVisible();
    await page.getByLabel("Full name").fill(patientName);
    await page.getByLabel("Birth date").fill("1990-04-17");
    await page.getByLabel("Phone number").fill(patientPhone);
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page).toHaveURL(/\/book\?/);
  });

  await test.step("the patient confirms the booking", async () => {
    await expect(
      page.getByRole("heading", { name: "Confirm your booking" }),
    ).toBeVisible();
    await expect(page.getByText(`Dr. ${displayName}`)).toBeVisible();
    await expect(page.getByText(`${actName} (30 minutes)`)).toBeVisible();
    await expect(page.getByText(/09:00/)).toBeVisible();
    await page
      .getByLabel("Note for the practice (optional)")
      .fill("First visit");
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(
      page.getByRole("heading", { name: "Your appointment is booked" }),
    ).toBeVisible();
  });

  await test.step("the appointment is in My appointments, with the doctor's name", async () => {
    // The menu's link: the confirmation on the page has one of the same name.
    await openAccountMenu(page);
    await page
      .getByRole("navigation")
      .getByRole("link", { name: "My appointments" })
      .click();
    await expect(page).toHaveURL(/\/appointments$/);
    const card = page.getByRole("article", {
      name: `Appointment with Dr. ${displayName}`,
    });
    await expect(card).toBeVisible();
    await expect(card.getByText(actName)).toBeVisible();
    await expect(card.getByText("Booked")).toBeVisible();
    await expect(card.getByRole("link", { name: practicePhone })).toBeVisible();
  });

  await test.step("the public slots no longer offer that time", async () => {
    expect(await publicSlots()).not.toContain(startsAt);
  });

  const { context: doctorContext, page: doctorPage } = await newContext();
  await test.step("the doctor sees it under Online bookings with the patient's name and phone", async () => {
    await signIn(token, doctorContext);
    await doctorPage.goto("/dashboard/");
    await doctorPage
      .getByRole("link", { name: "Online bookings", exact: true })
      .click();
    await expect(doctorPage).toHaveURL(/\/dashboard\/online-bookings$/);
    const row = doctorPage.getByRole("row").filter({ hasText: patientName });
    await expect(row).toBeVisible();
    await expect(row.getByRole("link", { name: patientPhone })).toBeVisible();
    await expect(row.getByText("First visit")).toBeVisible();
    await expect(row.getByText("Booked")).toBeVisible();
  });

  await test.step("the patient cancels", async () => {
    const card = page.getByRole("article", {
      name: `Appointment with Dr. ${displayName}`,
    });
    await card.getByRole("button", { name: "Cancel appointment" }).click();
    await page
      .getByRole("alertdialog", { name: "Cancel this appointment?" })
      .getByRole("button", { name: "Cancel appointment" })
      .click();
    await expect(card.getByText("Cancelled", { exact: true })).toBeVisible();
    await expect(card.getByText("by you", { exact: true })).toBeVisible();
  });

  await test.step("the time is offered again, and the doctor's list shows the booking cancelled", async () => {
    expect(await publicSlots()).toContain(startsAt);
    await doctorPage.reload();
    const row = doctorPage.getByRole("row").filter({ hasText: patientName });
    await expect(row.getByText("Cancelled")).toBeVisible();
    await expect(row.getByText("by the patient")).toBeVisible();
    const doctorApi = await Api.create(token);
    const { items } = await doctorApi.onlineAppointments();
    await doctorApi.dispose();
    expect(items).toEqual([
      expect.objectContaining({ status: "CANCELLED", startsAt }),
    ]);
  });

  await anonymous.dispose();
});

test("two acts of different lengths offer their own start times, back to back after a booking", async ({
  page,
  admin,
}) => {
  const date = tunisDate(2);
  /** The UTC instant of a Tunis clock time on `date` (UTC+1). */
  const tunis = (time: string) =>
    new Date(`${date}T${time}:00.000+01:00`).toISOString();
  const scalingName = `Scaling ${uniqueWord()}`;
  const implantName = `Implant consultation ${uniqueWord()}`;
  const displayName = `Karim ${uniqueWord()}`;

  const { doctorId, slug, scalingId, implantId } =
    await test.step("set-up: a doctor with 09:00-12:00, a 45-minute and a 60-minute act", async () => {
      const account = newAccount("lengths-doctor");
      const anonymous = await Api.create();
      const { token: signUpToken } = await anonymous.signUp(account);
      const applicant = await Api.create(signUpToken);
      const application = await applicant.apply({
        practiceName: `Clinique ${uniqueWord()}`,
        address: { city: `Ville${uniqueWord()}` },
        phoneNumber: "+216 71 234 570",
        licenceNumber: "TN-E2E-LENGTHS",
      });
      const approved = await admin.approveApplication(application._id);
      expect(approved).toMatchObject({ status: "APPROVED", roleGranted: true });
      const doctorToken = await anonymous.login(
        account.email,
        account.password,
      );
      const doctorApi = await Api.create(doctorToken);
      await doctorApi.saveMyWeek(
        [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          startTime: "09:00",
          endTime: "12:00",
        })),
      );
      const scaling = await doctorApi.createAct({
        name: scalingName,
        description: "Removal of plaque and tartar.",
        price: 60,
        durationMinutes: 45,
      });
      const implant = await doctorApi.createAct({
        name: implantName,
        description: "A first talk about an implant.",
        price: 90,
        durationMinutes: 60,
      });
      for (const act of [scaling, implant])
        await doctorApi.updateAct(act._id, { bookableOnline: true });
      await doctorApi.saveBookingSettings({
        timezone: TIME_ZONE,
        horizonDays: 60,
        minNoticeMinutes: 120,
        cancellationDeadlineHours: 24,
        onlineBookingEnabled: true,
      });
      const profile = await doctorApi.saveMyDoctorProfile({
        displayName,
        title: "Dr.",
        isListed: true,
      });
      await Promise.all([
        anonymous.dispose(),
        applicant.dispose(),
        doctorApi.dispose(),
      ]);
      return {
        doctorId: decodeToken(doctorToken).userId,
        slug: profile.slug,
        scalingId: scaling._id,
        implantId: implant._id,
      };
    });

  const anonymous = await Api.create();
  const slotsOf = async (actId: string) => {
    const response = await anonymous.publicSlots(doctorId, {
      actId,
      from: date,
      days: 1,
    });
    expect(response.status()).toBe(200);
    return (await response.json()).slots as string[];
  };
  /** The times the doctor's page offers for `actName` on `date`. */
  const timesOnThePage = async (actName: string) => {
    await page.goto(`/doctors/${slug}`);
    const booking = page.getByRole("region", { name: "Book an appointment" });
    await booking.getByLabel(new RegExp(actName)).check();
    const day = booking.getByRole("group", {
      name: new RegExp(`Free times on .*${dayAndMonth(date)}`),
    });
    await expect(day.getByRole("button").first()).toBeVisible();
    return day.getByRole("button").allTextContents();
  };

  await test.step("with nothing booked, each act steps by its own length from 09:00", async () => {
    expect(await slotsOf(scalingId)).toEqual(
      ["09:00", "09:45", "10:30", "11:15"].map(tunis),
    );
    expect(await slotsOf(implantId)).toEqual(
      ["09:00", "10:00", "11:00"].map(tunis),
    );
    expect(await timesOnThePage(scalingName)).toEqual([
      "09:00",
      "09:45",
      "10:30",
      "11:15",
    ]);
    expect(await timesOnThePage(implantName)).toEqual([
      "09:00",
      "10:00",
      "11:00",
    ]);
  });

  const patientAccount = newAccount("lengths-patient");
  const signUp = await Api.create();
  const { token: patientToken } = await signUp.signUp(patientAccount);
  await signUp.dispose();
  const patient = await Api.create(patientToken);
  const book = (actId: string, time: string) =>
    patient.post("/medical-histories/bookings", {
      doctorId,
      actId,
      startsAt: tunis(time),
      patient: {
        fullName: `Sami ${uniqueWord()}`,
        birthDate: "1988-02-03",
        phoneNumber: "+216 98 765 435",
      },
    });

  await test.step("after a 45-minute booking at 09:00, the 60-minute act starts at 09:45", async () => {
    const booked = await book(scalingId, "09:00");
    expect(booked.status(), await booked.text()).toBe(201);
    expect(await booked.json()).toMatchObject({
      startsAt: tunis("09:00"),
      endsAt: tunis("09:45"),
    });

    expect(await slotsOf(implantId)).toEqual(["09:45", "10:45"].map(tunis));
    expect(await slotsOf(scalingId)).toEqual(
      ["09:45", "10:30", "11:15"].map(tunis),
    );
    expect(await timesOnThePage(implantName)).toEqual(["09:45", "10:45"]);
  });

  await test.step("a time that is not offered is refused; the offered one is booked", async () => {
    const refused = await book(implantId, "10:00");
    expect(refused.status()).toBe(409);
    expect((await refused.json()).message).toBe(
      "This time is no longer available",
    );
    const booked = await book(implantId, "09:45");
    expect(booked.status(), await booked.text()).toBe(201);
    expect(await slotsOf(scalingId)).toEqual(["10:45"].map(tunis));
  });

  await Promise.all([anonymous.dispose(), patient.dispose()]);
});
