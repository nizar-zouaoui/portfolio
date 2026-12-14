/**
 * Acts (the catalog of procedures): list, create with validation, search
 * with special characters, edit, archive and restore (each with confirm), and
 * the API's duplicate-name error under its field.
 */
import { uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { answerNextConfirm, firstCell, formAlert, rowWith, searchList, tableRows, toast } from "./support/ui";

test.beforeEach(async ({ signIn, doctor }) => {
  await signIn(doctor.token);
});

const openActs = async (page: import("@playwright/test").Page) => {
  await page.goto("/dashboard/acts");
  await expect(page.getByRole("heading", { name: "Acts", exact: true })).toBeVisible();
};

const DESCRIPTION = "A composite filling of one tooth, shade matched.";

test("creating an act checks the fields and adds it to the catalog", async ({ page, admin }) => {
  const name = `Filling ${uniqueWord()}`;
  await openActs(page);
  // An empty catalog offers "Add act" twice: in the page header and in the empty state.
  await page.getByRole("link", { name: "Add act" }).first().click();

  await test.step("required fields", async () => {
    await page.getByRole("button", { name: "Save act" }).click();
    await expect(page.getByText("Procedure name is required")).toBeVisible();
    await expect(page.getByText("Description is required")).toBeVisible();
    await expect(page.getByText("Price is required")).toBeVisible();
    await expect(page.getByText("Duration is required")).toBeVisible();
    await expect(page.getByLabel(/Duration \(minutes\)/)).toHaveValue("");
  });

  await test.step("description length and price", async () => {
    await page.getByRole("textbox", { name: "Procedure name" }).fill(name);
    await page.getByRole("textbox", { name: "Procedure description" }).fill("Too short");
    await page.getByRole("spinbutton", { name: "Procedure cost" }).fill("-5");
    await page.getByRole("button", { name: "Save act" }).click();
    await expect(page.getByText("Description must be at least 20 characters")).toBeVisible();
    await expect(page.getByText("Price cannot be negative")).toBeVisible();
  });

  await test.step("a valid act is saved", async () => {
    await page.getByRole("textbox", { name: "Procedure description" }).fill(DESCRIPTION);
    await page.getByRole("spinbutton", { name: "Procedure cost" }).fill("120.50");
    await page.getByRole("spinbutton", { name: "Duration (minutes)" }).fill("47");
    await page.getByRole("button", { name: "Save act" }).click();
    await expect(
      page.getByText("Duration must be a whole number of minutes from 5 to 480, in steps of 5")
    ).toBeVisible();
    await page.getByRole("spinbutton", { name: "Duration (minutes)" }).fill("45");
    await page.getByRole("button", { name: "Save act" }).click();
    await expect(toast(page, "Successfully added the act")).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/acts\?/);
  });

  await searchList(page, name);
  const row = rowWith(page, name);
  await expect(row).toContainText("120.500 DT");
  await expect(row).toContainText(DESCRIPTION);
  await expect(row).toContainText("45 min");
  expect(await admin.findAct(name)).toMatchObject({
    price: 120.5,
    description: DESCRIPTION,
    durationMinutes: 45,
  });
});

test("search finds a name with an ampersand and shows it as typed", async ({ page, admin }) => {
  const word = uniqueWord();
  const name = `Scaling & Polishing (${word})`;
  await admin.createAct({ name, description: DESCRIPTION, price: 80 });
  await admin.createAct({ name: `Scaling ${word} only`, description: DESCRIPTION, price: 60 });

  await openActs(page);
  await searchList(page, `& Polishing (${word}`);
  await expect(tableRows(page)).toHaveCount(1);
  await expect(firstCell(tableRows(page).first())).toContainText(name);
  expect(await page.getByRole("table").innerText()).not.toContain("&amp;");
});

test("editing an act shows the stored values and saves the changes", async ({ page, admin }) => {
  const word = uniqueWord();
  const act = await admin.createAct({ name: `Crown ${word}`, description: DESCRIPTION, price: 300 });

  await openActs(page);
  await searchList(page, word);
  await rowWith(page, act.name).getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("textbox", { name: "Procedure name" })).toHaveValue(act.name);
  await expect(page.getByRole("textbox", { name: "Procedure description" })).toHaveValue(DESCRIPTION);
  await expect(page.getByRole("spinbutton", { name: "Procedure cost" })).toHaveValue("300");

  const newDescription = "A ceramic crown, two visits, temporary crown included.";
  await page.getByRole("textbox", { name: "Procedure description" }).fill(newDescription);
  await page.getByRole("spinbutton", { name: "Procedure cost" }).fill("350");
  await page.getByRole("button", { name: "Save act" }).click();
  await expect(toast(page, "Successfully updated the act")).toBeVisible();

  await openActs(page);
  await searchList(page, word);
  const row = rowWith(page, act.name);
  await expect(row).toContainText("350 DT");
  await expect(row).toContainText(newDescription);
  expect(await admin.findAct(act.name)).toMatchObject({ _id: act._id, price: 350, description: newDescription });
});

test("archiving an act asks first, can be cancelled, and the act can be restored", async ({ page, admin }) => {
  const word = uniqueWord();
  const act = await admin.createAct({ name: `Extraction ${word}`, description: DESCRIPTION, price: 90 });

  await openActs(page);
  await searchList(page, word);
  const row = rowWith(page, act.name);
  await expect(row.getByRole("button", { name: "Delete" })).toHaveCount(0);

  const dismissed = answerNextConfirm(page, false);
  await row.getByRole("button", { name: "Archive" }).click();
  expect(await dismissed).toBe(
    `Archive act "${act.name}"? It will be hidden from the act list, from new appointments and from online booking. ` +
      "Existing appointments keep it with the name and price they were made with. " +
      'You can restore it later under "Show archived".'
  );
  await expect(row).toBeVisible();

  const accepted = answerNextConfirm(page, true);
  await row.getByRole("button", { name: "Archive" }).click();
  await accepted;
  await expect(toast(page, "The act is archived")).toBeVisible();
  await expect(row).toHaveCount(0);
  const stored = await admin.get(`/medical-histories/acts/${act._id}`);
  expect(stored.status()).toBe(200);
  expect(await stored.json()).toMatchObject({ name: act.name, archived: true });

  await page.getByRole("switch", { name: "Show archived" }).check();
  const archivedRow = rowWith(page, act.name);
  await expect(archivedRow).toContainText("Archived");
  // Restoring asks first too.
  const restored = answerNextConfirm(page, true);
  await archivedRow.getByRole("button", { name: "Restore" }).click();
  expect(await restored).toContain(act.name);
  await expect(toast(page, "The act is restored")).toBeVisible();
  await expect(archivedRow).toHaveCount(0);
  await page.getByRole("switch", { name: "Show archived" }).uncheck();
  await expect(rowWith(page, act.name)).toBeVisible();
});

test("a duplicate act name is refused under the name field", async ({ page, admin, consoleErrors }) => {
  consoleErrors.allow(/status of 400/);
  const name = `Whitening ${uniqueWord()}`;
  await admin.createAct({ name, description: DESCRIPTION, price: 200 });

  await page.goto("/dashboard/acts/add");
  await page.getByRole("textbox", { name: "Procedure name" }).fill(name);
  await page.getByRole("textbox", { name: "Procedure description" }).fill(DESCRIPTION);
  await page.getByRole("spinbutton", { name: "Procedure cost" }).fill("10");
  await page.getByRole("spinbutton", { name: "Duration (minutes)" }).fill("30");
  const response = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/acts"));
  await page.getByRole("button", { name: "Save act" }).click();
  const body = (await (await response).json()) as { message: string; fields: { path: string; msg: string }[] };
  expect((await response).status()).toBe(400);

  expect(body.fields.map((field) => field.path)).toContain("name");

  // Said in plain words under the field the server named, not in a toast.
  await expect(
    formAlert(page, "An act with this name already exists. Choose another name.")
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Procedure name" })).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/acts\/add$/);
  expect((await admin.findActs(name)).items).toHaveLength(1);
});
