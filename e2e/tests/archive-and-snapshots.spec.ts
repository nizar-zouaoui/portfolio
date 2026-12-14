/**
 * Archive instead of delete, and appointments that keep what they were made
 * with (build step 6b). A doctor enters an appointment with an act, then
 * renames, re-prices and archives the act: the appointment still shows the
 * old name and price, the act is gone from the selection and from the list,
 * and both come back after a restore. A patient is archived, leaves the
 * list, is found under "Show archived" and restored.
 */
import { Page } from "@playwright/test";

import { tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { answerNextConfirm, rowWith, searchList, tableRows, toast } from "./support/ui";

test.beforeEach(async ({ signIn, doctor }) => {
  await signIn(doctor.token);
});

const DESCRIPTION = "Ceramic inlay, one visit, impression included.";

const openActs = async (page: Page) => {
  await page.goto("/dashboard/acts");
  await expect(page.getByRole("heading", { name: "Acts", exact: true })).toBeVisible();
};

test("an appointment keeps its act's name and price after the act is renamed, re-priced and archived", async ({
  page,
  admin,
}) => {
  const word = uniqueWord();
  const act = await admin.createAct({ name: `Inlay ${word}`, description: DESCRIPTION, price: 210 });
  const patient = await admin.createPatient({
    fullName: `Nour ${word}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1979-12-12",
  });
  const history = `/dashboard/patients/${patient._id}/medical-histories`;

  await test.step("the doctor enters an appointment with the act", async () => {
    await page.goto(history);
    await page.getByRole("link", { name: "New appointment" }).click();
    await expect(page.getByRole("heading", { name: "New appointment", exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: "Appointment start" }).fill("2030-06-04T09:00");
    await page.getByRole("textbox", { name: "Appointment notes" }).fill("Inlay on 46, impression taken.");
    await page.getByRole("button", { name: "Add medical procedure" }).click();
    await page.getByRole("combobox", { name: "Medical act 1" }).selectOption({ label: `${act.name} · 210 DT` });
    // The form requires a payment status.
    await page.getByRole("radio", { name: "Pending" }).check();
    await page.getByRole("button", { name: "Save appointment" }).click();
    await expect(toast(page, "Successfully added the appointment")).toBeVisible();
    await expect(tableRows(page).first()).toContainText(act.name);
    await expect(tableRows(page).first()).toContainText("210 DT");
  });

  const newName = `Onlay ${word}`;
  await test.step("the act is renamed and re-priced on its edit page, then archived", async () => {
    await openActs(page);
    await searchList(page, word);
    await rowWith(page, act.name).getByRole("link", { name: "Edit" }).click();
    await page.getByRole("textbox", { name: "Procedure name" }).fill(newName);
    await page.getByRole("spinbutton", { name: "Procedure cost" }).fill("260");
    await page.getByRole("button", { name: "Save act" }).click();
    await expect(toast(page, "Successfully updated the act")).toBeVisible();

    await openActs(page);
    await searchList(page, word);
    const row = rowWith(page, newName);
    await expect(row).toContainText("260 DT");
    const accepted = answerNextConfirm(page, true);
    await row.getByRole("button", { name: "Archive" }).click();
    await accepted;
    await expect(toast(page, "The act is archived")).toBeVisible();
    await expect(row).toHaveCount(0);
  });

  await test.step("the appointment still shows the old name and price", async () => {
    await page.goto(history);
    const row = tableRows(page).first();
    await expect(row).toContainText(act.name);
    await expect(row).toContainText("210 DT");
    await expect(row).not.toContainText(newName);
    await expect(row).not.toContainText("260 DT");
    const { items } = await admin.appointments(patient.medicalHistoryId);
    expect(items[0].acts[0]).toMatchObject({ name: act.name, price: 210 });
  });

  await test.step("the act is not offered for a new appointment", async () => {
    await page.getByRole("link", { name: "New appointment" }).click();
    await page.getByRole("button", { name: "Add medical procedure" }).click();
    const select = page.getByRole("combobox", { name: "Medical act 1" });
    await expect(select.getByRole("option", { name: new RegExp(word) })).toHaveCount(0);
  });

  await test.step("the appointment's edit page still shows it, archived, with the stored values", async () => {
    await page.goto(history);
    await tableRows(page).first().getByRole("link", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { name: "Edit appointment", exact: true })).toBeVisible();
    const select = page.getByRole("combobox", { name: "Medical act 1" });
    await expect(select.getByRole("option", { selected: true })).toHaveText(`${act.name} · 210 DT (archived)`);
  });

  await test.step("restored, the act is back in the list and in the selection", async () => {
    await openActs(page);
    await page.getByRole("switch", { name: "Show archived" }).check();
    await searchList(page, word);
    const restored = answerNextConfirm(page, true);
    await rowWith(page, newName).getByRole("button", { name: "Restore" }).click();
    expect(await restored).toContain(newName);
    await expect(toast(page, "The act is restored")).toBeVisible();
    await page.getByRole("switch", { name: "Show archived" }).uncheck();
    await expect(rowWith(page, newName)).toBeVisible();

    await page.goto(history);
    await page.getByRole("link", { name: "New appointment" }).click();
    await page.getByRole("button", { name: "Add medical procedure" }).click();
    await expect(
      page.getByRole("combobox", { name: "Medical act 1" }).getByRole("option", { name: `${newName} · 260 DT` })
    ).toHaveCount(1);
    // The existing appointment is unchanged by the restore too.
    const { items } = await admin.appointments(patient.medicalHistoryId);
    expect(items[0].acts[0]).toMatchObject({ name: act.name, price: 210 });
  });
});

test("an archived patient leaves the list, is found under Show archived and is restored", async ({ page, admin }) => {
  const word = uniqueWord();
  const patient = await admin.createPatient({
    fullName: `Yasmine ${word}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1993-02-14",
  });

  await page.goto("/dashboard/patients");
  await searchList(page, word);
  const accepted = answerNextConfirm(page, true);
  await rowWith(page, patient.fullName).getByRole("button", { name: "Archive" }).click();
  expect(await accepted).toContain(`Archive patient "${patient.fullName}"?`);
  await expect(toast(page, "The patient is archived")).toBeVisible();
  await expect(rowWith(page, patient.fullName)).toHaveCount(0);

  await page.getByRole("switch", { name: "Show archived" }).check();
  const archived = rowWith(page, patient.fullName);
  await expect(archived).toBeVisible();
  await archived.getByRole("button", { name: "Restore" }).click();
  await expect(toast(page, "The patient is restored")).toBeVisible();
  await page.getByRole("switch", { name: "Show archived" }).uncheck();
  await expect(rowWith(page, patient.fullName)).toBeVisible();
});
