/**
 * Booking emails (email step 4) on the whole stack, with real emails read
 * from the test mail catcher: the medical-histories API marks the notices in
 * the booking's and the cancellation's own writes, its background job hands
 * them to the notifications API, which sends them over SMTP.
 *
 * What it proves:
 * 1. a patient books online (the same POST /bookings the booking page sends,
 *    through the gateway with the patient's own session) and both the
 *    patient's confirmation and the doctor's notice arrive, with the date and
 *    time in the practice's time zone, the patient's name for the doctor and
 *    the link to the right page;
 * 2. the patient cancels and both cancellation emails arrive;
 * 3. one reminder arrives for an appointment that is due: a second booking is
 *    made three days ahead (outside the 24-hour window, so it is owed a
 *    reminder), then its start is moved to two hours from now straight in
 *    the run's test database, as if a day had passed. The job's next pass
 *    (every 2 seconds in the e2e stack) sends exactly one reminder.
 *
 * The browser journey of booking and cancelling is online-booking.spec's;
 * here the emails are the subject, so the set-up goes through the API.
 */
import { Api, decodeToken } from "./support/api";
import { newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { deleteMessagesTo, messagesTo, waitForMessage } from "./support/mail";
import { runCollection, toObjectId, withTestServer } from "../src/db";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(Date.now() + offset * DAY));

/**
 * How the emails show an instant in Tunis: "Wednesday 2 December 2026 at
 * 10:30 (Africa/Tunis time, GMT+1)". Computed here on its own, so the spec
 * checks the emails' wording rather than reusing their code.
 */
const shownInTunis = (instant: string) => {
  const date = new Date(instant);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, ...options }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${part({ weekday: "long" })} ${part({ day: "numeric" })} ${part({ month: "long" })} ${part({ year: "numeric" })} at ${time} (Africa/Tunis time, GMT+1)`;
};

test("booking emails: the confirmation and the doctor's notice, both cancellation emails, and one reminder", async ({
  admin,
}) => {
  const doctorAccount = newAccount("emails-doctor");
  const patientAccount = newAccount("emails-patient");
  const patientName = `Leila ${uniqueWord()}`;
  const firstStart = `${tunisDate(2)}T08:00:00.000Z`; // 09:00 in Tunis
  const secondStart = `${tunisDate(3)}T09:00:00.000Z`; // 10:00 in Tunis
  const practiceName = `Clinique ${uniqueWord()}`;
  const displayName = `Amira ${uniqueWord()}`;

  const { doctorId, actId, doctorToken } = await test.step("set-up: a bookable doctor with a confirmed address", async () => {
    const anonymous = await Api.create();
    const { token } = await anonymous.signUp(doctorAccount);
    const applicant = await Api.create(token);
    const application = await applicant.apply({
      practiceName,
      address: { city: `Ville${uniqueWord()}` },
      phoneNumber: "+216 71 234 569",
      licenceNumber: "TN-E2E-EMAILS",
    });
    await admin.approveApplication(application._id);
    const doctorToken = await anonymous.login(doctorAccount.email, doctorAccount.password);
    const doctor = await Api.create(doctorToken);
    await doctor.saveMyWeek(
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "12:00" }))
    );
    const act = await doctor.createAct({
      name: `Check-up ${uniqueWord()}`,
      description: "A routine check of the teeth and gums.",
      price: 40,
    });
    await doctor.updateAct(act._id, { bookableOnline: true, durationMinutes: 30 });
    await doctor.saveBookingSettings({
      timezone: TIME_ZONE,
      slotMinutes: 30,
      horizonDays: 60,
      minNoticeMinutes: 120,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: true,
    });
    // The name the patient's emails show, as the public profile shows it.
    await doctor.saveMyDoctorProfile({ displayName, title: "Dr.", isListed: false });
    const doctorId = decodeToken(doctorToken).userId;
    await Promise.all([anonymous.dispose(), applicant.dispose(), doctor.dispose()]);
    return { doctorId, actId: act._id, doctorToken };
  });

  const anonymous = await Api.create();
  const { token: patientToken } = await anonymous.signUp(patientAccount);
  await anonymous.dispose();
  const patient = await Api.create(patientToken);
  const book = async (startsAt: string) => {
    const response = await patient.post("/medical-histories/bookings", {
      doctorId,
      actId,
      startsAt,
      patient: { fullName: patientName, birthDate: "1990-04-17", phoneNumber: "+216 98 765 434" },
      patientNote: "First visit",
    });
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json()).id as string;
  };

  try {
    const firstId = await test.step("the patient books; both emails arrive with the time in Tunis", async () => {
      const id = await book(firstStart);
      const shown = shownInTunis(firstStart);
      expect(shown).toMatch(/ at 09:00 \(Africa\/Tunis time, GMT\+1\)$/);

      const confirmation = await waitForMessage(patientAccount.email, { subject: /^Your appointment .*is booked: / });
      // The doctor's and the practice's names come from the practices API
      // (its service route for the medical-histories API).
      const withWhom = ` with Dr. ${displayName} at ${practiceName}`;
      expect(confirmation.Subject).toBe(`Your appointment${withWhom} is booked: ${shown}`);
      expect(confirmation.Text).toContain(`Your appointment${withWhom} is booked for ${shown}.`);
      expect(confirmation.Text).toMatch(/https:\/\/localhost:\d+\/appointments\b/);

      const notice = await waitForMessage(doctorAccount.email, { subject: /^New online booking/ });
      expect(notice.Subject).toBe(`New online booking: ${shown}`);
      expect(notice.Text).toContain(`${patientName} booked an appointment with you online for ${shown}.`);
      expect(notice.Text).toMatch(/https:\/\/localhost:\d+\/dashboard\/online-bookings\b/);

      for (const message of [confirmation, notice]) {
        expect(message.Text).not.toContain("First visit");
        expect(message.Text).not.toContain("+216");
        expect(message.Text).not.toMatch(/token/i);
      }
      return id;
    });

    await test.step("the patient cancels; both cancellation emails arrive", async () => {
      const response = await patient.post(`/medical-histories/bookings/${firstId}/cancel`);
      expect(response.status()).toBe(200);
      const shown = shownInTunis(firstStart);

      const toPatient = await waitForMessage(patientAccount.email, { subject: /^Appointment cancelled/ });
      expect(toPatient.Subject).toBe(`Appointment cancelled: ${shown}`);
      expect(toPatient.Text).toContain(
        `You cancelled your appointment with Dr. ${displayName} at ${practiceName} on ${shown}.`
      );

      const toDoctor = await waitForMessage(doctorAccount.email, { subject: /^Online booking cancelled/ });
      expect(toDoctor.Text).toContain(`${patientName} cancelled their online booking of ${shown}.`);
    });

    await test.step("one reminder arrives once the second booking is due", async () => {
      const id = await book(secondStart);
      await waitForMessage(patientAccount.email, {
        subject: new RegExp(`is booked: ${shownInTunis(secondStart).slice(0, 20)}`),
      });
      // As if two days had passed: the appointment now starts in two hours
      // (on the minute), inside the 24-hour window, its reminder not handled.
      const dueStart = new Date(Math.ceil((Date.now() + 2 * HOUR) / 60_000) * 60_000);
      await withTestServer(async (connection) => {
        const result = await runCollection(connection, "medical_histories", "appointments").updateOne(
          { _id: toObjectId(id) },
          { $set: { startsAt: dueStart, endsAt: new Date(dueStart.getTime() + 30 * 60_000) } }
        );
        expect(result.modifiedCount).toBe(1);
      });
      const shown = shownInTunis(dueStart.toISOString());

      const reminder = await waitForMessage(patientAccount.email, { subject: /^Reminder: your appointment/ });
      expect(reminder.Subject).toBe(`Reminder: your appointment with Dr. ${displayName} at ${practiceName} on ${shown}`);

      // Several more passes of the job (every 2 seconds) send no second one.
      await new Promise((resolve) => setTimeout(resolve, 6_000));
      const reminders = (await messagesTo(patientAccount.email)).filter((message) =>
        message.Subject.startsWith("Reminder:")
      );
      expect(reminders).toHaveLength(1);
      // The doctor gets no reminder.
      expect(
        (await messagesTo(doctorAccount.email)).filter((message) => message.Subject.startsWith("Reminder:"))
      ).toEqual([]);
    });

    await test.step("the practice cannot delete the booking while it is booked: it is told to cancel it first", async () => {
      const doctor = await Api.create(doctorToken);
      const { items } = await doctor.onlineAppointments({ status: "BOOKED" });
      expect(items).toHaveLength(1);
      const response = await doctor.delete(`/medical-histories/appointments/${items[0]._id}`);
      expect(response.status()).toBe(409);
      expect((await response.json()).message).toMatch(/Cancel it first, so the patient is told/);
      expect((await doctor.onlineAppointments({ status: "BOOKED" })).items).toHaveLength(1);
      await doctor.dispose();
    });
  } finally {
    await patient.dispose();
    await deleteMessagesTo([patientAccount.email, doctorAccount.email]);
  }
});
