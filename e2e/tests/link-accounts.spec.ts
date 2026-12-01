/**
 * Linking an online account to a patient record (build step 6a), through
 * the gateway with real pages. A practice has a patient record with a past
 * appointment the doctor entered with a private note. That person signs up
 * and books online. The doctor opens Online bookings, sees the record as a
 * possible match and links it after the confirmation naming both sides. The
 * patient's My appointments now also shows the past appointment, marked as
 * coming from the practice's record, and never the note. The patient books
 * again and the doctor sees that booking already in the record. The patient
 * removes the connection and the past appointment is gone from the list.
 *
 * Set-up that is not the subject (the practice, the record, the account's
 * profile) goes through the API; the booking, the link and the removal go
 * through the pages. The practice keeps Africa/Tunis (UTC+1 all year).
 */
import { Api } from "./support/api";
import { newAccount, tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { messagesTo, waitForMessage } from "./support/mail";
import { answerNextConfirm, toast } from "./support/ui";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;
const PRIVATE_NOTE = "Private note: suspected bruxism, discuss a night guard";

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(
    new Date(Date.now() + offset * DAY),
  );

test("the doctor links a booking's account to the patient record, and the patient sees and removes it", async ({
  page,
  admin,
  signIn,
  newContext,
}) => {
  const patientName = `Leila ${uniqueWord()}`;
  const birthDate = "1990-04-17";
  const phone = tunisianPhone();
  const profilePhone = `+216 ${phone.slice(0, 2)} ${phone.slice(2, 5)} ${phone.slice(5)}`;
  const checkUpName = `Check-up ${uniqueWord()}`;
  const fillingName = `Filling ${uniqueWord()}`;
  const firstStart = `${tunisDate(2)}T08:00:00.000Z`; // 09:00 in Tunis
  const secondStart = `${tunisDate(3)}T08:30:00.000Z`; // 09:30 in Tunis

  const practiceName = `Clinique ${uniqueWord()}`;
  const { doctorToken, doctorEmail, slug, checkUpId, record } =
    await test.step("set-up: a bookable doctor, and a patient record with a past visit and a private note", async () => {
      const account = newAccount("link-doctor");
      const anonymous = await Api.create();
      const { token: signUpToken } = await anonymous.signUp(account);
      const applicant = await Api.create(signUpToken);
      const application = await applicant.apply({
        practiceName,
        address: { city: `Ville${uniqueWord()}` },
        phoneNumber: "+216 71 234 567",
        licenceNumber: "TN-E2E-LINK",
      });
      expect(await admin.approveApplication(application._id)).toMatchObject({
        roleGranted: true,
      });
      const token = await anonymous.login(account.email, account.password);
      const doctorApi = await Api.create(token);
      await doctorApi.saveMyWeek(
        [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          startTime: "09:00",
          endTime: "12:00",
        })),
      );
      const checkUp = await doctorApi.createAct({
        name: checkUpName,
        description: "A routine check.",
        price: 40,
      });
      await doctorApi.updateAct(checkUp._id, {
        bookableOnline: true,
        durationMinutes: 30,
      });
      const filling = await doctorApi.createAct({
        name: fillingName,
        description: "A filling.",
        price: 70,
      });
      await doctorApi.saveBookingSettings({
        timezone: TIME_ZONE,
        horizonDays: 60,
        minNoticeMinutes: 120,
        cancellationDeadlineHours: 24,
        onlineBookingEnabled: true,
      });
      const profile = await doctorApi.saveMyDoctorProfile({
        displayName: `Sami ${uniqueWord()}`,
        title: "Dr.",
        isListed: true,
      });
      const patient = await doctorApi.createPatient({
        fullName: patientName,
        phoneNumber: phone,
        birthDate,
      });
      const visit = await doctorApi.createAppointment(
        patient.medicalHistoryId,
        {
          startsAt: new Date(Date.now() - 20 * DAY).toISOString(),
          notes: PRIVATE_NOTE,
          paymentStatus: "PAID",
          confirmedPrice: 70,
          acts: [{ id: filling._id, teeth: "36" }],
        },
      );
      expect(visit).toMatchObject({ status: "COMPLETED", notes: PRIVATE_NOTE });
      await Promise.all([
        anonymous.dispose(),
        applicant.dispose(),
        doctorApi.dispose(),
      ]);
      return {
        doctorToken: token,
        doctorEmail: account.email,
        slug: profile.slug,
        checkUpId: checkUp._id,
        record: patient,
      };
    });

  const patientAccount = newAccount("link-patient");
  const patientToken =
    await test.step("that person signs up and fills in the profile", async () => {
      const account = patientAccount;
      const anonymous = await Api.create();
      const { token } = await anonymous.signUp(account);
      const patientApi = await Api.create(token);
      await patientApi.saveMyProfile({
        fullName: patientName,
        birthDate,
        phoneNumber: profilePhone,
      });
      await Promise.all([anonymous.dispose(), patientApi.dispose()]);
      await signIn(token);
      return token;
    });

  const bookThroughPage = async (startsAt: string) => {
    await page.goto(
      `/book?doctor=${slug}&act=${checkUpId}&at=${encodeURIComponent(startsAt)}`,
    );
    await expect(
      page.getByRole("heading", { name: "Confirm your booking" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(
      page.getByRole("heading", { name: "Your appointment is booked" }),
    ).toBeVisible();
  };

  await test.step("the patient books online, and sees only that booking", async () => {
    await bookThroughPage(firstStart);
    await page.goto("/appointments");
    await expect(
      page.getByRole("region", { name: "Upcoming" }).getByRole("article"),
    ).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Past" })).toHaveCount(0);
    await expect(page.getByText(fillingName)).toHaveCount(0);
  });

  const { context: doctorContext, page: doctorPage } = await newContext();
  await test.step("the doctor sees the record as a possible match and links it after the confirmation", async () => {
    await signIn(doctorToken, doctorContext);
    await doctorPage.goto("/dashboard/online-bookings");
    const row = doctorPage.getByRole("row").filter({ hasText: patientName });
    await expect(row.getByText("Not in a patient record yet")).toBeVisible();
    await row
      .getByRole("button", { name: `Link ${patientName} to a patient` })
      .click();

    const panel = doctorPage.getByRole("dialog", {
      name: `Link ${patientName} to a patient`,
    });
    await expect(panel.getByText(patientAccount.email)).toBeVisible();
    await expect(
      panel.getByText(/entered by the person who booked and are not verified/),
    ).toBeVisible();
    const matches = panel.getByRole("region", { name: "Possible matches" });
    await expect(
      matches.getByText("Matches: Name, Birth date, Phone"),
    ).toBeVisible();
    const question = answerNextConfirm(doctorPage, true);
    await matches
      .getByRole("button", { name: `Link to ${patientName}` })
      .click();
    expect(await question).toBe(
      `Link the account ${patientAccount.email}, which booked as ${patientName}, born 17 Apr 1990, to the patient record ${patientName}, born 17 Apr 1990? The account will see this record's appointments.\n\nThe name, birth date and phone were entered by the person who booked and are not verified. Link only when you are sure it is the same person, for example after seeing them at the practice.`,
    );
    await expect(toast(doctorPage, `Linked to ${patientName}`)).toBeVisible();
    const linkedRow = doctorPage
      .getByRole("row")
      .filter({ hasText: patientName });
    await expect(
      linkedRow.getByRole("link", { name: patientName }),
    ).toHaveAttribute(
      "href",
      new RegExp(`/patients/${record._id}/medical-histories$`),
    );
    await expect(
      linkedRow.getByText("Not in a patient record yet"),
    ).toHaveCount(0);

    // The record's page tells the practice which account is linked, and who linked it.
    await linkedRow.getByRole("link", { name: patientName }).click();
    await expect(
      doctorPage.getByText("Linked to an online account"),
    ).toBeVisible();
    await expect(doctorPage.getByText(/^Account:/)).toContainText(
      patientAccount.email,
    );
    await expect(doctorPage.getByText(/^Account:/)).toContainText(
      `linked by ${doctorEmail}`,
    );
  });

  await test.step("the linked account gets one email naming the practice, with nothing from the record", async () => {
    const linked = await waitForMessage(patientAccount.email, {
      subject: /linked your .* account to a patient record/,
    });
    expect(linked.Subject).toContain(practiceName);
    expect(linked.Text).toContain(`${practiceName} linked your`);
    expect(linked.Text).toMatch(/https?:\/\/[^\s]+\/appointments\s/);
    expect(linked.Text).toContain("Remove my connection to this practice");
    for (const secret of [
      patientName,
      birthDate,
      phone,
      profilePhone,
      "bruxism",
    ]) {
      expect(linked.Text).not.toContain(secret);
      expect(linked.HTML).not.toContain(secret);
    }
    expect(
      (await messagesTo(patientAccount.email)).filter((message) =>
        /linked your/.test(message.Subject),
      ),
    ).toHaveLength(1);
  });

  await test.step("the patient's list now also shows the past visit from the record, never the note", async () => {
    await page.goto("/appointments");
    const past = page.getByRole("region", { name: "Past" });
    const visit = past.getByRole("article");
    await expect(visit).toHaveCount(1);
    await expect(
      visit.getByText("From your record at this practice"),
    ).toBeVisible();
    await expect(visit.getByText(fillingName)).toBeVisible();
    await expect(visit.getByText("Completed")).toBeVisible();
    await expect(page.getByText(/bruxism/)).toHaveCount(0);

    const patientApi = await Api.create(patientToken);
    const mine = await patientApi.myBookings();
    await patientApi.dispose();
    expect(mine.items).toHaveLength(2);
    for (const secret of [
      "bruxism",
      "notes",
      record.medicalHistoryId,
      "practiceId",
      "medicalHistoryId",
    ])
      expect(mine.text).not.toContain(secret);
  });

  await test.step("the patient books again, and the doctor sees that booking already in the record", async () => {
    await bookThroughPage(secondStart);
    await doctorPage.goto("/dashboard/online-bookings");
    const rows = doctorPage.getByRole("row").filter({ hasText: patientName });
    await expect(rows).toHaveCount(2);
    await expect(rows.getByRole("link", { name: patientName })).toHaveCount(2);
    await expect(
      doctorPage.getByText("Not in a patient record yet"),
    ).toHaveCount(0);

    const doctorApi = await Api.create(doctorToken);
    const { items } = await doctorApi.onlineAppointments();
    await doctorApi.dispose();
    const second = items.find((item) => item.startsAt === secondStart);
    expect(second).toMatchObject({
      linked: true,
      medicalHistoryId: record.medicalHistoryId,
    });
  });

  await test.step("the patient removes the connection, and the past visit is gone from the list", async () => {
    await page.goto("/appointments");
    const visit = page
      .getByRole("region", { name: "Past" })
      .getByRole("article");
    await visit
      .getByRole("button", { name: "Remove my connection to this practice" })
      .click();
    const question = page.getByRole("alertdialog", {
      name: "Remove the connection?",
    });
    await expect(
      question.getByText(/those appointments disappear from this list/),
    ).toBeVisible();
    await question.getByRole("button", { name: "Remove connection" }).click();

    await expect(page.getByRole("region", { name: "Past" })).toHaveCount(0);
    await expect(page.getByText(fillingName)).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Upcoming" }).getByRole("article"),
    ).toHaveCount(2);
  });
});
