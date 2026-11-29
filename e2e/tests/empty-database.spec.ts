/**
 * The empty states of the two global lists. This file is its own project
 * ("empty-database"), which runs alone before every other test: the
 * patients and acts lists are shared by all tests, so they are empty only
 * before any other test has added to them.
 */
import { expect, test } from "./support/fixtures";

test.beforeEach(async ({ signIn, doctor }) => {
  await signIn(doctor.token);
});

test("the patients list shows its empty state", async ({ page }) => {
  await page.goto("/dashboard/patients");
  await expect(page.getByRole("heading", { name: "Patient Directory" })).toBeVisible();
  await expect(page.getByText("0 patients registered")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No data found" })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("Total Patients")).toBeVisible();
});

test("the acts list shows its empty state", async ({ page }) => {
  await page.goto("/dashboard/acts");
  await expect(page.getByRole("heading", { name: "Medical Acts" })).toBeVisible();
  await expect(page.getByText("0 medical acts in your catalog")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No data found" })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});
