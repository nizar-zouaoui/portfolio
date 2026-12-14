/**
 * Email confirmation (email step 2), with real emails read from the test
 * mail catcher: a new account is told to check its inbox, receives the
 * confirmation email, opens its link (in another browser: no sign-in is
 * needed, and the first browser does not have to sign in again) and books
 * an appointment. An unconfirmed account is told to confirm when it tries
 * to book and when it applies as a dentist. Changing the address through
 * the profile: the current password, a notice to the old address with the
 * new one masked, the link to the new address, and signing in with it.
 *
 * Every test uses addresses of its own and reads only their mail.
 */
import { Api, decodeToken } from "./support/api";
import { Account, newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { confirmThroughLink, messagesTo, waitForMessage } from "./support/mail";
import { signUpThroughClient } from "./support/ui";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(Date.now() + offset * DAY));

const CONFIRM_SUBJECT = /Confirm your email address/;

type Bookable = { slug: string; actId: string; displayName: string };

/** A bookable doctor of its own new practice (its applicant confirmed in the database). */
const bookableDoctor = async (admin: Api): Promise<Bookable> => {
  const account = newAccount("confirm-doctor");
  const anonymous = await Api.create();
  const { token } = await anonymous.signUp(account);
  const applicant = await Api.create(token);
  const application = await applicant.apply({
    practiceName: `Clinique ${uniqueWord()}`,
    address: { city: `Ville${uniqueWord()}` },
    phoneNumber: "+216 71 234 568",
    licenceNumber: "TN-E2E-CONFIRM",
  });
  await admin.approveApplication(application._id);
  const doctorApi = await Api.create(await anonymous.login(account.email, account.password));
  await doctorApi.saveMyWeek(
    [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "12:00" }))
  );
  const act = await doctorApi.createAct({
    name: `Check-up ${uniqueWord()}`,
    description: "A routine check of the teeth and gums.",
    price: 40,
  });
  await doctorApi.updateAct(act._id, { bookableOnline: true, durationMinutes: 30 });
  await doctorApi.saveBookingSettings({
    timezone: TIME_ZONE,
    horizonDays: 60,
    minNoticeMinutes: 120,
    cancellationDeadlineHours: 24,
    onlineBookingEnabled: true,
  });
  const displayName = `Amira ${uniqueWord()}`;
  const profile = await doctorApi.saveMyDoctorProfile({ displayName, title: "Dr.", isListed: true });
  await Promise.all([anonymous.dispose(), applicant.dispose(), doctorApi.dispose()]);
  return { slug: profile.slug, actId: act._id, displayName };
};

/** The booking step of a choice, as the doctor's page links to it. */
const bookingPage = ({ slug, actId }: Bookable, at: string) =>
  `/book?doctor=${encodeURIComponent(slug)}&act=${encodeURIComponent(actId)}&at=${encodeURIComponent(at)}`;

const PROFILE = { fullName: "Leila Ben Ali", birthDate: "1990-04-17", phoneNumber: "+216 98 765 433" };

/** The account's own profile, so a booking does not stop at the profile page. */
const saveProfile = async (account: Account) => {
  const api = await Api.create();
  const session = await api.login(account.email, account.password);
  const own = await Api.create(session);
  await own.saveMyProfile(PROFILE);
  await Promise.all([api.dispose(), own.dispose()]);
};

test("a new account receives the confirmation email, confirms in another browser and books without signing in again", async ({
  page,
  admin,
  newContext,
  consoleErrors,
}) => {
  // Using the link a second time is refused with a 400, which the browser logs.
  consoleErrors.allow(/status of 400/);
  const doctor = await bookableDoctor(admin);
  const account = newAccount("confirm-patient");
  const at = `${tunisDate(3)}T08:30:00.000Z`; // 09:30 in Tunis

  await test.step("sign up: the page says to check the inbox, and every page reminds of it", async () => {
    await signUpThroughClient(page, account);
    await expect(page).toHaveURL("/confirm-email");
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
    await expect(page.getByRole("main").getByText(account.email)).toBeVisible();
    await page.goto("/appointments");
    await expect(page.getByRole("region", { name: "Confirm your email address" })).toBeVisible();
  });

  const email = await test.step("the confirmation email arrives, with the link in its fragment", async () => {
    const message = await waitForMessage(account.email, { subject: CONFIRM_SUBJECT });
    expect(message.Text).toMatch(/works once, for 24 hours/);
    expect(message.Text).toMatch(/you can ignore this email/);
    expect(message.Text).not.toMatch(/[?&]token=/);
    expect(message.Text).toMatch(/Confirm only if you created the account yourself/);
    return message;
  });

  await test.step("opened in another browser, signed out: nothing is sent until the button, then the address is confirmed", async () => {
    const other = await newContext();
    const answer = await confirmThroughLink(other.page, email);
    expect(answer.status()).toBe(200);
    // The token went in the body, never in the address.
    expect(answer.request().url()).not.toContain("token");
    await expect(other.page.getByRole("heading", { name: "Your email address is confirmed" })).toBeVisible();
    expect(new URL(other.page.url()).hash).toBe("");
    const headers = await (await other.page.request.get("/confirm-email")).headers();
    expect(headers["referrer-policy"]).toBe("no-referrer");
    await other.context.close();
  });

  await test.step("the link works once", async () => {
    const other = await newContext();
    await confirmThroughLink(other.page, email);
    // The page's own message (Next's route announcer is an alert too).
    await expect(other.page.getByText(/This link does not work any more/)).toBeVisible();
    await other.context.close();
  });

  await test.step("the first browser books without signing in again", async () => {
    await saveProfile(account);
    await page.goto(bookingPage(doctor, at));
    await expect(page.getByRole("heading", { name: "Confirm your booking" })).toBeVisible();
    // This page load renewed the session: the notice is gone.
    await expect(page.getByRole("region", { name: "Confirm your email address" })).toHaveCount(0);
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(page.getByRole("heading", { name: "Your appointment is booked" })).toBeVisible();
  });
});

test("an unconfirmed account is told to confirm when it tries to book and when it applies as a dentist", async ({
  page,
  admin,
  signIn,
  consoleErrors,
}) => {
  // The refusals are 403 answers, which the browser logs.
  consoleErrors.allow(/status of 403/);
  const doctor = await bookableDoctor(admin);
  const account = newAccount("unconfirmed");
  const anonymous = await Api.create();
  const { token } = await anonymous.signUp(account, { confirmEmail: false });
  expect(decodeToken(token).emailConfirmed).toBe(false);
  await anonymous.dispose();
  await saveProfile(account);
  await signIn(account);

  await test.step("booking: the page says to confirm and offers a new link, nothing is booked", async () => {
    await page.goto(bookingPage(doctor, `${tunisDate(4)}T09:00:00.000Z`));
    await page.getByRole("button", { name: "Confirm booking" }).click();
    const prompt = page.getByRole("alert").filter({ hasText: "Before you can book online" });
    await expect(prompt).toBeVisible();
    await prompt.getByRole("button", { name: "Send the link again" }).click();
    await expect(prompt.getByRole("status")).toContainText("a new link is on its way");
    const api = await Api.create(await (await Api.create()).login(account.email, account.password));
    expect((await api.myBookings()).totalCount).toBe(0);
    // The API refuses it too, with the one documented message.
    const direct = await api.post("/medical-histories/bookings", {});
    expect(direct.status()).toBe(403);
    expect((await direct.json()).message).toMatch(/confirm your email address first/);
    await api.dispose();
  });

  await test.step("the new link arrives (the sign-up's link and this one)", async () => {
    await expect.poll(async () => (await messagesTo(account.email)).length, { timeout: 30_000 }).toBe(2);
  });

  await test.step("applying as a dentist: said up front, and refused with the same prompt", async () => {
    await page.goto("/application");
    await expect(page.getByText(/Before you can send your application/)).toBeVisible();
    await page.getByRole("textbox", { name: "Practice name" }).fill(`Smile ${uniqueWord()}`);
    await page.getByRole("textbox", { name: "City" }).fill("Sfax");
    await page.getByRole("textbox", { name: "Phone number" }).fill("+216 74 000 001");
    await page.getByRole("textbox", { name: "Licence number" }).fill("TN-E2E-UNCONFIRMED");
    await page.getByRole("button", { name: "Send application" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Before you can send your application" })
    ).toBeVisible();
    const api = await Api.create(await (await Api.create()).login(account.email, account.password));
    expect(await api.myApplications()).toEqual([]);
    await api.dispose();
  });
});

test("changing the address through the profile, with the email round trip", async ({
  page,
  signIn,
  consoleErrors,
}) => {
  // The wrong password is refused with a 403, which the browser logs.
  consoleErrors.allow(/status of 403/);
  const account = newAccount("change-old");
  const newEmail = newAccount("change-new").email;
  const anonymous = await Api.create();
  await anonymous.signUp(account);
  await signIn(account);

  await test.step("a wrong current password is refused", async () => {
    await page.goto("/profile");
    await page.getByRole("textbox", { name: "New email address" }).fill(newEmail);
    await page.getByLabel("Current password").fill("not-the-password");
    await page.getByRole("button", { name: "Change email address" }).click();
    await expect(page.getByText("The current password is not correct")).toBeVisible();
  });

  await test.step("with the right password the new address waits for its link", async () => {
    await page.getByRole("textbox", { name: "New email address" }).fill(newEmail);
    await page.getByLabel("Current password").fill(account.password);
    await page.getByRole("button", { name: "Change email address" }).click();
    await expect(page.getByText(`We sent a confirmation link to ${newEmail}`)).toBeVisible();
    await expect(page.getByText(`Waiting for confirmation: ${newEmail}`)).toBeVisible();
    // Until then the old address still signs in.
    expect((await anonymous.post("/auth/auth/classic/login", { email: account.email, password: account.password })).status()).toBe(200);
  });

  await test.step("the old address gets a notice with the new one masked; the new one gets the link", async () => {
    // The account's address is confirmed (Api.signUp), so the notice goes to it.
    const notice = await waitForMessage(account.email, { subject: /email address was requested/ });
    expect(notice.Text).not.toContain(newEmail);
    expect(notice.Text).toMatch(/\*\*\*/);
    expect(notice.Text).not.toMatch(/#token=/);
    const link = await waitForMessage(newEmail, { subject: /Confirm your new email address/ });
    await confirmThroughLink(page, link);
    await expect(page.getByRole("heading", { name: "Your new email address is confirmed" })).toBeVisible();
  });

  await test.step("the new address signs in, the old one no longer does", async () => {
    expect((await anonymous.post("/auth/auth/classic/login", { email: newEmail, password: account.password })).status()).toBe(200);
    expect((await anonymous.post("/auth/auth/classic/login", { email: account.email, password: account.password })).status()).toBe(401);
    await page.goto("/profile");
    await expect(page.getByRole("main").getByText(newEmail)).toBeVisible();
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  });
  await anonymous.dispose();
});
