/**
 * Practices: a doctor placed in the first practice by an administrator
 * renames it on the dashboard's Practice page; an administrator suspends and
 * reactivates it on the All practices page. Both the page and the API are checked.
 *
 * The first practice is shared by the whole run (the seeded administrator
 * belongs to it too), so this file runs its tests one after the other and
 * restores the practice's name and status at the end.
 */
import { Api, decodeToken } from "./support/api";
import { newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { answerNextConfirm, rowWith, searchList, toast } from "./support/ui";
import { FIRST_PRACTICE_ID } from "../src/config";

test.describe.configure({ mode: "serial" });

let originalName: string;

test.beforeAll(async ({ adminToken }) => {
  const admin = await Api.create(adminToken);
  originalName = (await admin.practice(FIRST_PRACTICE_ID)).name;
  await admin.dispose();
});

test.afterAll(async ({ adminToken }) => {
  const admin = await Api.create(adminToken);
  // The administrator belongs to the first practice (seeded in it).
  await admin.updateMyPractice({ name: originalName });
  await admin.setPracticeStatus(FIRST_PRACTICE_ID, "ACTIVE");
  await admin.dispose();
});

/** A new DOCTOR account that an administrator placed in the first practice. */
const doctorInFirstPractice = async (admin: Api) => {
  const account = newAccount("practice-doctor");
  const anonymous = await Api.create();
  const { userId } = await anonymous.signUp(account);
  await admin.assignRole(userId, "DOCTOR");
  await admin.setPractice(userId, FIRST_PRACTICE_ID);
  const token = await anonymous.login(account.email, account.password);
  await anonymous.dispose();
  return { ...account, userId, token };
};

test("a doctor renames the practice on the Practice page and sees it after a reload", async ({
  page,
  admin,
  signIn,
}) => {
  const doctor = await doctorInFirstPractice(admin);
  expect(decodeToken(doctor.token).practiceId).toBe(FIRST_PRACTICE_ID);
  const newName = `Dentini ${uniqueWord()} Clinic`;
  await signIn(doctor.token);

  await test.step("the Practice link opens the doctor's practice", async () => {
    await page.goto("/dashboard/");
    await page.getByRole("link", { name: "Practice", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/practice$/);
    await expect(page.getByRole("textbox", { name: "Practice Name" })).toHaveValue(originalName);
    // A doctor has no admin list.
    await expect(page.getByRole("link", { name: "All practices", exact: true })).toHaveCount(0);
    // The slug is labelled as the practice's web name, not as an address.
    await expect(page.getByText("Web name:")).toBeVisible();
  });

  await test.step("rename and save", async () => {
    await page.getByRole("textbox", { name: "Practice Name" }).fill(newName);
    await page.getByRole("textbox", { name: "City" }).fill("Tunis");
    await page.getByRole("button", { name: "Save Practice" }).click();
    await expect(toast(page, "Practice saved")).toBeVisible();
  });

  await test.step("the new name is there after a reload", async () => {
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Practice Name" })).toHaveValue(newName);
    await expect(page.getByRole("heading", { name: newName })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "City" })).toHaveValue("Tunis");
  });

  const stored = await admin.practice(FIRST_PRACTICE_ID);
  expect(stored).toMatchObject({ name: newName, address: { city: "Tunis" }, status: "ACTIVE" });
  // A rename keeps the slug.
  expect(stored.slug).toBe("first-practice");
});

test("an administrator suspends and reactivates the practice on the All practices page", async ({
  page,
  admin,
  adminToken,
  signIn,
}) => {
  const { name } = await admin.practice(FIRST_PRACTICE_ID);
  await signIn(adminToken);

  await page.goto("/dashboard/");
  await page.getByRole("link", { name: "All practices", exact: true }).click();
  await expect(page.getByRole("heading", { name: "All practices", level: 1 })).toBeVisible();
  await searchList(page, name);
  const row = rowWith(page, name);
  await expect(row).toContainText("Active");

  await test.step("suspend, after the confirmation", async () => {
    const question = answerNextConfirm(page, true);
    await row.getByRole("button", { name: `Suspend ${name}` }).click();
    expect(await question).toBe(`Suspend practice "${name}"?`);
    await expect(toast(page, "Practice suspended")).toBeVisible();
    await expect(row).toContainText("Suspended");
    expect((await admin.practice(FIRST_PRACTICE_ID)).status).toBe("SUSPENDED");
  });

  await test.step("reactivate", async () => {
    await row.getByRole("button", { name: `Reactivate ${name}` }).click();
    await expect(toast(page, "Practice reactivated")).toBeVisible();
    await expect(row).toContainText("Active");
    expect((await admin.practice(FIRST_PRACTICE_ID)).status).toBe("ACTIVE");
  });
});
