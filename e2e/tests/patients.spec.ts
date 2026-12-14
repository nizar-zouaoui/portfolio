/**
 * Patients: the list, create with validation, search, sort, pagination,
 * edit and delete. Every test makes its own uniquely named patients and
 * searches for them, because other workers add patients at the same time.
 */
import { tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import {
  answerNextConfirm,
  firstCell,
  firstColumn,
  rowWith,
  searchList,
  tableRows,
  toast,
} from "./support/ui";

test.beforeEach(async ({ signIn, doctor }) => {
  await signIn(doctor.token);
});

/** The list writes a number in groups: "20 123 456". */
const phoneAsShown = (phone: string) => phone.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1 $2 $3");

const openPatients = async (page: import("@playwright/test").Page) => {
  await page.goto("/dashboard/patients");
  await expect(page.getByRole("heading", { name: "Patients", exact: true })).toBeVisible();
};

test("creating a patient checks the fields and adds it to the list", async ({ page, admin }) => {
  const fullName = `Amel ${uniqueWord()}`;
  const phone = tunisianPhone();

  await openPatients(page);
  // An empty list offers "Add patient" twice: in the page header and in the empty state.
  await page.getByRole("link", { name: "Add patient" }).first().click();
  await expect(page.getByRole("heading", { name: "Add patient", exact: true })).toBeVisible();

  await test.step("required fields", async () => {
    await page.getByRole("button", { name: "Save patient" }).click();
    await expect(page.getByText("Full name is required")).toBeVisible();
    await expect(page.getByText("Phone number is required")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Full name" })).toHaveAttribute("aria-invalid", "true");
  });

  await test.step("the Tunisian phone rule and the email format", async () => {
    await page.getByRole("textbox", { name: "Full name" }).fill(fullName);
    for (const invalid of ["12345678", "2012345", "+21620123456"]) {
      await page.getByRole("textbox", { name: "Phone number" }).fill(invalid);
      await page.getByRole("button", { name: "Save patient" }).click();
      await expect(page.getByText("Please enter a valid phone number")).toBeVisible();
    }
    await page.getByRole("textbox", { name: "Phone number" }).fill(phone);
    await page.getByRole("textbox", { name: "Email address" }).fill("not-an-email");
    await page.getByRole("button", { name: "Save patient" }).click();
    await expect(page.getByText("Please enter a valid email address")).toBeVisible();
    await expect(page.getByText("Please enter a valid phone number")).toHaveCount(0);
  });

  await test.step("a valid patient is saved", async () => {
    await page.getByRole("textbox", { name: "Email address" }).fill("amel@example.test");
    await page.getByRole("textbox", { name: "Birth date" }).fill("1990-05-04");
    await page.getByRole("button", { name: "Save patient" }).click();
    await expect(toast(page, "Successfully added the patient")).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/patients\?/);
  });

  await test.step("it is in the list and stored as entered", async () => {
    await searchList(page, fullName);
    const row = rowWith(page, fullName);
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(phoneAsShown(phone));
    await expect(row).toContainText("amel@example.test");
    await expect(row).toContainText("4 May 1990");
    const stored = await admin.findPatient(fullName);
    expect(stored).toMatchObject({ phoneNumber: phone, email: "amel@example.test" });
    expect(stored.birthDate.slice(0, 10)).toBe("1990-05-04");
    expect(stored.medicalHistoryId).toBeTruthy();
  });
});

test("search finds a name with an apostrophe and shows it as typed", async ({ page, admin }) => {
  const word = uniqueWord();
  const fullName = `Nour O'Neil-${word}`;
  await admin.createPatient({ fullName, phoneNumber: tunisianPhone(), birthDate: "1985-02-03" });
  await admin.createPatient({ fullName: `Other ${word}x`, phoneNumber: tunisianPhone(), birthDate: "1985-02-03" });

  await openPatients(page);
  await searchList(page, `O'Neil-${word}`);
  await expect(tableRows(page)).toHaveCount(1);
  // Exactly as stored: no HTML entity such as &#x27; or &amp;#39;.
  await expect(firstCell(tableRows(page).first())).toContainText(fullName);
  expect(await page.getByRole("table").innerText()).not.toMatch(/&(#x?27|#39|amp|apos);/);

  await test.step("a keyword with an ampersand is literal text, not an error", async () => {
    await searchList(page, `O'Neil & ${word}`);
    await expect(page.getByText(`Nothing matches "O'Neil & ${word}".`)).toBeVisible();
  });
});

test("the list sorts by name in both directions", async ({ page, admin }) => {
  const word = uniqueWord();
  // Created in an order that differs from the alphabetical one.
  for (const first of ["Bassem", "Chiraz", "Aziz"])
    await admin.createPatient({
      fullName: `${first} ${word}`,
      phoneNumber: tunisianPhone(),
      birthDate: "1970-01-01",
    });

  await openPatients(page);
  await searchList(page, word);
  // Default: newest first.
  await expect.poll(() => firstColumn(page)).toEqual([
    expect.stringContaining(`Aziz ${word}`),
    expect.stringContaining(`Chiraz ${word}`),
    expect.stringContaining(`Bassem ${word}`),
  ]);

  const header = page.getByRole("button", { name: "Patient name" });
  await header.click();
  await expect(page).toHaveURL(/sort-field=fullName/);
  await expect(page.getByRole("columnheader", { name: "Patient name" })).toHaveAttribute("aria-sort", "ascending");
  await expect.poll(() => firstColumn(page)).toEqual([
    expect.stringContaining("Aziz"),
    expect.stringContaining("Bassem"),
    expect.stringContaining("Chiraz"),
  ]);

  await header.click();
  await expect(page.getByRole("columnheader", { name: "Patient name" })).toHaveAttribute("aria-sort", "descending");
  await expect.poll(() => firstColumn(page)).toEqual([
    expect.stringContaining("Chiraz"),
    expect.stringContaining("Bassem"),
    expect.stringContaining("Aziz"),
  ]);
});

test("the list pages through more than one page", async ({ page, admin }) => {
  const word = uniqueWord();
  await admin.createPatients(
    Array.from({ length: 12 }, (_, i) => ({
      fullName: `Pat ${word} ${"abcdefghijkl"[i]}`,
      phoneNumber: tunisianPhone(),
      birthDate: "2000-01-01",
    }))
  );

  await openPatients(page);
  await searchList(page, word);
  await expect(page.getByText("12 patients", { exact: true })).toBeVisible();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect(tableRows(page)).toHaveCount(10);
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(tableRows(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
  await expect(page).toHaveURL(/page=2/);

  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect(tableRows(page)).toHaveCount(10);
});

test("editing a patient shows the stored values and saves the changes", async ({ page, admin }) => {
  const word = uniqueWord();
  const patient = await admin.createPatient({
    fullName: `Salma ${word}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1992-07-14",
    email: "salma@example.test",
  });

  await openPatients(page);
  await searchList(page, word);
  await rowWith(page, patient.fullName).getByRole("link", { name: "Edit" }).click();

  await expect(page.getByRole("textbox", { name: "Full name" })).toHaveValue(patient.fullName);
  await expect(page.getByRole("textbox", { name: "Phone number" })).toHaveValue(patient.phoneNumber);
  await expect(page.getByRole("textbox", { name: "Birth date" })).toHaveValue("1992-07-14");
  await expect(page.getByRole("textbox", { name: "Email address" })).toHaveValue("salma@example.test");

  const newName = `Salma Trabelsi ${word}`;
  const newPhone = tunisianPhone();
  await page.getByRole("textbox", { name: "Full name" }).fill(newName);
  await page.getByRole("textbox", { name: "Phone number" }).fill(newPhone);
  await page.getByRole("textbox", { name: "Birth date" }).fill("1992-07-15");
  await page.getByRole("button", { name: "Save patient" }).click();
  await expect(toast(page, "Successfully updated the patient")).toBeVisible();

  await openPatients(page);
  await searchList(page, word);
  const row = rowWith(page, newName);
  await expect(row).toContainText(phoneAsShown(newPhone));
  await expect(row).toContainText("15 Jul 1992");
  const stored = await admin.findPatient(newName);
  expect(stored).toMatchObject({ _id: patient._id, phoneNumber: newPhone, email: "salma@example.test" });
  expect(stored.birthDate.slice(0, 10)).toBe("1992-07-15");
});

test("archiving a patient asks first, can be cancelled, and the patient can be restored", async ({ page, admin }) => {
  const word = uniqueWord();
  const patient = await admin.createPatient({
    fullName: `Karim ${word}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1980-03-03",
  });

  await openPatients(page);
  await searchList(page, word);
  const row = rowWith(page, patient.fullName);

  await expect(row.getByRole("button", { name: "Delete" })).toHaveCount(0);
  const dismissed = answerNextConfirm(page, false);
  await row.getByRole("button", { name: "Archive" }).click();
  expect(await dismissed).toBe(
    `Archive patient "${patient.fullName}"? They will be hidden from the patient list and from matching suggestions for online bookings. ` +
      "Their medical history, appointments and any link to an online account are kept. " +
      'You can restore them later under "Show archived".'
  );
  await expect(row).toBeVisible();

  const accepted = answerNextConfirm(page, true);
  await row.getByRole("button", { name: "Archive" }).click();
  await accepted;
  await expect(toast(page, "The patient is archived")).toBeVisible();
  await expect(row).toHaveCount(0);
  await expect(page.getByText(/^Nothing matches "/)).toBeVisible();
  const stored = await admin.get(`/patients/patients/${patient._id}`);
  expect(stored.status()).toBe(200);
  expect(await stored.json()).toMatchObject({ fullName: patient.fullName, archived: true });

  await test.step("found under Show archived, its appointments page says it is archived", async () => {
    await page.getByRole("switch", { name: "Show archived" }).check();
    const archivedRow = rowWith(page, patient.fullName);
    await expect(archivedRow).toBeVisible();
    await archivedRow.getByRole("link", { name: "Appointments", exact: true }).click();
    await expect(page.getByRole("status", { name: "Archived patient" })).toBeVisible();
    await page.goBack();
  });

  await test.step("restored, it is back in the list", async () => {
    const archivedRow = rowWith(page, patient.fullName);
    await archivedRow.getByRole("button", { name: "Restore" }).click();
    await expect(toast(page, "The patient is restored")).toBeVisible();
    await expect(archivedRow).toHaveCount(0);
    await page.getByRole("switch", { name: "Show archived" }).uncheck();
    await expect(rowWith(page, patient.fullName)).toBeVisible();
    expect(await admin.findPatient(patient.fullName)).toMatchObject({ _id: patient._id, archived: false });
  });
});
