/**
 * The empty states of the two global lists. This file is its own project
 * ("empty-database"), which runs alone before every other test: the
 * patients and acts lists are shared by all tests, so they are empty only
 * before any other test has added to them.
 */
import { expect, test } from "./support/fixtures";
import { tableRows } from "./support/ui";

test.beforeEach(async ({ signIn, doctor }) => {
  await signIn(doctor.token);
});

test("the patients list shows its empty state", async ({ page }) => {
  await page.goto("/dashboard/patients");
  await expect(page.getByRole("heading", { name: "Patients", exact: true })).toBeVisible();
  await expect(page.getByText("0 patients", { exact: true })).toBeVisible();
  await expect(page.getByText("No patients yet.")).toBeVisible();
  // The way on: "Add patient" in the page header and in the empty state.
  await expect(page.getByRole("link", { name: "Add patient" })).toHaveCount(2);
  // The table keeps its column headings (as drawn) and has no row.
  await expect(tableRows(page)).toHaveCount(0);
  await expect(page.getByText("Total Patients")).toHaveCount(0);
});

test("the acts list shows its empty state", async ({ page }) => {
  await page.goto("/dashboard/acts");
  await expect(page.getByRole("heading", { name: "Acts", exact: true })).toBeVisible();
  await expect(page.getByText("0 acts", { exact: true })).toBeVisible();
  await expect(page.getByText("No acts yet.")).toBeVisible();
  await expect(tableRows(page)).toHaveCount(0);
});
