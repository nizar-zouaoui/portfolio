/**
 * Doctor applications (build step 3), through the gateway: a dentist signs
 * up with its practice details and waits without dashboard access; an
 * administrator approves the application in the dashboard, which creates the
 * practice and makes the dentist its doctor (the practices API asks the auth
 * API with a service token); the dentist refreshes its session, opens the
 * dashboard and works in its own new practice, seeing none of the first
 * practice's patients. A second dentist is rejected and sees the reason.
 */
import { Api, confirmEmailOfAddress, decodeToken } from "./support/api";
import { newAccount, tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { confirmThroughLink, messagesTo, waitForMessage } from "./support/mail";
import {
  answerNextConfirm,
  expectClinicDashboard,
  openAccountMenu,
  rowWith,
  searchList,
  signUpAsDentistThroughClient,
  toast,
} from "./support/ui";
import { FIRST_PRACTICE_ID } from "../src/config";

const apiToken = async (context: import("@playwright/test").BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === "__Host-AUTH_SESSION")?.value;

/** Opens an application on the administrator's Applications page. */
const openApplication = async (
  adminPage: import("@playwright/test").Page,
  practiceName: string
) => {
  await adminPage.goto("/dashboard/");
  await adminPage.getByRole("link", { name: "Applications", exact: true }).click();
  await expect(adminPage.getByRole("heading", { name: "Applications", level: 1 })).toBeVisible();
  // Pending applications are listed by default.
  await expect(adminPage.getByRole("combobox", { name: "Status" })).toHaveValue("PENDING");
  await searchList(adminPage, practiceName);
  await rowWith(adminPage, practiceName)
    .getByRole("link", { name: `Open the application of ${practiceName}` })
    .click();
  await expect(adminPage.getByRole("heading", { name: practiceName })).toBeVisible();
};

test("a dentist applies, is approved and works in its own new practice", async ({
  page,
  admin,
  adminToken,
  newContext,
  signIn,
}) => {
  const dentist = newAccount("dentist");
  const practiceName = `Smile ${uniqueWord()} Dental`;
  // A patient of the first practice that the new practice must never see.
  const firstPracticePatient = await admin.createPatient({
    fullName: `Amel ${uniqueWord()}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1985-04-12",
  });

  await test.step("sign up as a dentist: the application is under review", async () => {
    await signUpAsDentistThroughClient(page, dentist, {
      name: practiceName,
      city: "Sfax",
      street: "12 Avenue Habib Bourguiba",
      phone: "+216 74 000 000",
      licence: "TN-E2E-1234",
    });
    // Applying needs a confirmed address (A32): the application waits,
    // filled in, next to the request to confirm.
    await expect(page).toHaveURL("/application");
    await expect(page.getByText(/Before you can send your application/)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Practice name" })).toHaveValue(practiceName);
  });

  await test.step("the dentist confirms the address with the link of the real email, then sends the application", async () => {
    const email = await waitForMessage(dentist.email, { subject: /Confirm your email address/ });
    await confirmThroughLink(page, email);
    await expect(page.getByRole("heading", { name: "Your email address is confirmed" })).toBeVisible();
    await page.goto("/application");
    await expect(page.getByText(/Before you can send your application/)).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Practice name" })).toHaveValue(practiceName);
    await page.getByRole("button", { name: "Send application" }).click();
    await expect(
      page.getByRole("heading", { name: "Your application is under review" })
    ).toBeVisible();
    await expect(page.getByText(practiceName)).toBeVisible();
    await expect(page.getByText("TN-E2E-1234")).toBeVisible();
  });

  await test.step("the account is a USER with a pending application and no dashboard access", async () => {
    const token = (await apiToken(page.context()))!;
    expect(decodeToken(token).role.name).toBe("USER");
    expect(decodeToken(token)).not.toHaveProperty("practiceId");
    const api = await Api.create(token);
    const [application] = await api.myApplications();
    expect(application).toMatchObject({
      status: "PENDING",
      practiceName,
      applicantEmail: dentist.email,
      address: { city: "Sfax", street: "12 Avenue Habib Bourguiba" },
      roleGranted: false,
    });
    expect((await api.get("/practices/practices/mine")).status()).toBe(403);
    expect((await api.get("/patients/patients")).status()).toBe(403);
    // Only an administrator reads an application by id.
    expect((await api.get(`/practices/applications/${application._id}`)).status()).toBe(403);
    await api.dispose();

    await page.goto("/dashboard/");
    await expect(page.getByRole("heading", { name: "Waiting for access" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Patients" })).toHaveCount(0);
  });

  await test.step("the client's navbar links to the application page", async () => {
    await page.goto("/");
    await openAccountMenu(page);
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My application" })
    ).toBeVisible();
  });

  await test.step("the administrator approves it in the dashboard", async () => {
    const { context: adminContext, page: adminPage } = await newContext();
    await signIn(adminToken, adminContext);
    await openApplication(adminPage, practiceName);
    await expect(adminPage.getByText("TN-E2E-1234")).toBeVisible();
    await expect(adminPage.getByText(dentist.email).first()).toBeVisible();

    const question = answerNextConfirm(adminPage, true);
    await adminPage.getByRole("button", { name: "Approve" }).click();
    expect(await question).toContain(`Approve the application of "${practiceName}"?`);
    await expect(toast(adminPage, "Application approved: the practice is ready")).toBeVisible();
    await expect(adminPage.getByText("Approved", { exact: true })).toBeVisible();
    await expect(adminPage.getByRole("button", { name: "Approve" })).toHaveCount(0);
  });

  await test.step("the approval email reaches the dentist, with the link to the dashboard and nothing else", async () => {
    const approved = await waitForMessage(dentist.email, { subject: /doctor application was approved/ });
    expect(approved.Text).toContain("The dashboard is now available to your account.");
    expect(approved.Text).toMatch(/https?:\/\/[^\s]+\/dashboard\s/);
    expect(approved.Text).not.toMatch(/token|password/i);
    // Sent once: the repeat of nothing, and no refusal.
    expect(
      (await messagesTo(dentist.email)).filter((message) => /doctor application was/.test(message.Subject))
    ).toHaveLength(1);
  });

  const {
    items: [application],
  } = await admin.applications({ status: "APPROVED", keyword: practiceName, limit: 100 });

  await test.step("approval created exactly one practice and granted the role", async () => {
    expect(application).toMatchObject({ status: "APPROVED", roleGranted: true });
    const practice = await admin.practice(application.practiceId!);
    expect(practice).toMatchObject({
      name: practiceName,
      status: "ACTIVE",
      address: { city: "Sfax" },
      phoneNumber: "+216 74 000 000",
    });
    const { items } = await admin.findPractices(practiceName);
    expect(items).toHaveLength(1);
  });

  await test.step("the dentist refreshes its session and opens the dashboard", async () => {
    await page.goto("/application");
    await expect(page.getByRole("heading", { name: "Your application was approved" })).toBeVisible();
    await page.getByRole("button", { name: "Open the dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard\/?$/);
    await expectClinicDashboard(page);
    const token = decodeToken((await apiToken(page.context()))!);
    expect(token.role.name).toBe("DOCTOR");
    expect(token.practiceId).toBe(application.practiceId);
    expect(token.practiceId).not.toBe(FIRST_PRACTICE_ID);
  });

  await test.step("the Practice page shows the new practice's name", async () => {
    await page.getByRole("link", { name: "Practice", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Practice name" })).toHaveValue(practiceName);
    await expect(page.getByRole("heading", { name: practiceName })).toBeVisible();
  });

  await test.step("none of the first practice's patients are visible", async () => {
    const api = await Api.create((await apiToken(page.context()))!);
    const { totalCount } = await api.findPatients(firstPracticePatient.fullName);
    expect(totalCount).toBe(0);
    expect((await api.get(`/patients/patients/${firstPracticePatient._id}`)).status()).toBe(404);
    await api.dispose();

    await page.goto("/dashboard/patients");
    await expect(page.getByRole("heading", { name: "Patients", exact: true })).toBeVisible();
    await searchList(page, firstPracticePatient.fullName);
    await expect(page.getByText("0 patients", { exact: true })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: firstPracticePatient.fullName })).toHaveCount(0);
  });
});

test("a second dentist is rejected and sees the reason on the application page", async ({
  page,
  adminToken,
  newContext,
  signIn,
  consoleErrors,
}) => {
  // The address is confirmed in the database while the page holds a token
  // from before: the application is refused once (403, which the browser
  // logs), the session renewed and the application sent again.
  consoleErrors.allow(/status of 403/);
  const dentist = newAccount("rejected");
  const practiceName = `Bright ${uniqueWord()} Teeth`;
  const reason = `Licence number not found in the register (${uniqueWord()})`;

  await signUpAsDentistThroughClient(page, dentist, {
    name: practiceName,
    city: "Sousse",
    phone: "73 000 000",
    licence: "TN-E2E-0000",
  });
  // The email round trip is the first test's subject: here the address is
  // confirmed straight in the test database. The page still holds a token
  // without the claim: sending renews the session once and goes through.
  await expect(page.getByText(/Before you can send your application/)).toBeVisible();
  await confirmEmailOfAddress(dentist.email);
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByRole("heading", { name: "Your application is under review" })).toBeVisible();

  await test.step("the administrator rejects it with a reason", async () => {
    const { context: adminContext, page: adminPage } = await newContext();
    await signIn(adminToken, adminContext);
    await openApplication(adminPage, practiceName);
    // Reject opens a dialog that asks for the reason.
    await adminPage.getByRole("button", { name: "Reject" }).click();
    const dialog = adminPage.getByRole("dialog", { name: "Reject this application?" });
    await dialog.getByRole("textbox", { name: "Reason for rejection" }).fill(reason);
    await dialog.getByRole("button", { name: "Reject" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(toast(adminPage, "Application rejected")).toBeVisible();
    await expect(adminPage.getByText(reason)).toBeVisible();
  });

  await test.step("the refusal email reaches the dentist, points to the application page and holds no reason", async () => {
    const refused = await waitForMessage(dentist.email, { subject: /doctor application was not approved/ });
    // The link stands alone on its line (the layout's footer follows it).
    expect(refused.Text).toMatch(/^https?:\/\/[^\s]+\/application\s*$/m);
    expect(refused.Text).not.toContain(reason);
    expect(refused.HTML).not.toContain(reason);
    expect(
      (await messagesTo(dentist.email)).filter((message) => /doctor application was/.test(message.Subject))
    ).toHaveLength(1);
  });

  await test.step("the dentist sees the reason and the form to apply again", async () => {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your application was rejected" })).toBeVisible();
    await expect(page.getByText(reason)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Practice name" })).toHaveValue(practiceName);
    await expect(page.getByRole("button", { name: "Send again" })).toBeVisible();
  });

  await test.step("the account stays a USER in no practice", async () => {
    const token = decodeToken((await apiToken(page.context()))!);
    expect(token.role.name).toBe("USER");
    expect(token).not.toHaveProperty("practiceId");
  });
});
