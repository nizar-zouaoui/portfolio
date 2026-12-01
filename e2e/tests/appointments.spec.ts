/**
 * Appointments: a patient's history (empty state), adding an appointment
 * with two procedures and the total cost rules, its start, duration and
 * status, editing and deleting.
 */
import { Page } from "@playwright/test";

import { Act, Api, Patient } from "./support/api";
import { tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { answerNextConfirm, dinars, rowWith, searchList, tableRows, toast } from "./support/ui";

test.beforeEach(async ({ signIn, doctor }) => {
  await signIn(doctor.token);
});

const DESCRIPTION = "Standard procedure, about thirty minutes.";

const setUp = async (admin: Api) => {
  const word = uniqueWord();
  const crown = await admin.createAct({ name: `Crown ${word}`, description: DESCRIPTION, price: 300 });
  const filling = await admin.createAct({ name: `Filling ${word}`, description: DESCRIPTION, price: 120.5 });
  const patient = await admin.createPatient({
    fullName: `Hela ${word}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1988-09-09",
  });
  return { word, crown, filling, patient };
};

const openHistory = async (page: Page, patient: Patient) => {
  await page.goto(`/dashboard/patients/${patient._id}/medical-histories`);
  await expect(page.getByRole("heading", { name: "Appointments", exact: true })).toBeVisible();
};

const option = (act: Act) => `${act.name} - ${dinars(act.price)}`;

/**
 * A date and time as the browser shows it, in the ISO form the API stores.
 * The browser runs in Africa/Tunis (playwright.config.ts), which is UTC+1 all
 * year; this test process may run in any time zone.
 */
const localIso = (dateTime: string) => new Date(`${dateTime}:00+01:00`).toISOString();

test("a patient's history starts empty and is reached from the patients list", async ({ page, admin }) => {
  const { word, patient } = await setUp(admin);
  await page.goto("/dashboard/patients");
  await searchList(page, word);
  await rowWith(page, patient.fullName).getByRole("link", { name: "Appointments", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/patients/${patient._id}/medical-histories`));
  await expect(page.getByRole("heading", { name: "Appointments", exact: true })).toBeVisible();
  await expect(page.getByText(/· 0 appointments$/)).toBeVisible();
  await expect(page.getByText("No appointments for this patient yet.")).toBeVisible();
});

test("adding an appointment with two procedures computes the total cost", async ({ page, admin }) => {
  const { crown, filling, patient } = await setUp(admin);
  await openHistory(page, patient);
  await page.getByRole("link", { name: "New appointment" }).click();
  await expect(page.getByRole("heading", { name: "New appointment", exact: true })).toBeVisible();

  const totalCost = page.getByRole("spinbutton", { name: "Total cost" });

  await test.step("the form asks for at least one procedure", async () => {
    await page.getByRole("textbox", { name: "Appointment notes" }).fill("Crown on 11, filling on 36.");
    await page.getByRole("button", { name: "Save appointment" }).click();
    await expect(page.getByText("Add at least one medical procedure")).toBeVisible();
  });

  await test.step("two procedures with tooth numbers", async () => {
    await page.getByRole("textbox", { name: "Appointment start" }).fill("2030-03-05T10:30");
    await page.getByRole("combobox", { name: "Duration" }).selectOption({ label: "45 minutes" });
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("BOOKED");
    await page.getByRole("button", { name: "Add medical procedure" }).click();
    await page.getByRole("button", { name: "Add medical procedure" }).click();
    await page.getByRole("combobox", { name: "Medical act 1" }).selectOption({ label: option(crown) });
    await page.getByRole("textbox", { name: "Affected teeth 1" }).fill("11, 12");
    await expect(totalCost).toHaveValue("300");
    await page.getByRole("combobox", { name: "Medical act 2" }).selectOption({ label: option(filling) });
    await page.getByRole("textbox", { name: "Affected teeth 2" }).fill("36");
    await expect(totalCost).toHaveValue("420.5");
  });

  await test.step("Free makes it 0, and it can be overridden", async () => {
    await page.getByRole("radio", { name: "Free" }).check();
    await expect(totalCost).toHaveValue("0");
    await page.getByRole("radio", { name: "Paid" }).check();
    await expect(totalCost).toHaveValue("420.5");
    await totalCost.fill("400");
  });

  await page.getByRole("button", { name: "Save appointment" }).click();
  await expect(toast(page, "Successfully added the appointment")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Appointments", exact: true })).toBeVisible();

  const row = tableRows(page).first();
  await expect(tableRows(page)).toHaveCount(1);
  await expect(row).toContainText("Tue 5 Mar 2030");
  await expect(row).toContainText("10:30 to 11:15");
  await expect(row).toContainText("Booked");
  await expect(row).toContainText(crown.name);
  await expect(row.getByText(`Tooth 11, 12`)).toBeVisible();
  await expect(row).toContainText(filling.name);
  await expect(row.getByText("Tooth 36")).toBeVisible();
  await expect(row).toContainText("Paid");

  const { items } = await admin.appointments(patient.medicalHistoryId);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    medicalHistoryId: patient.medicalHistoryId,
    startsAt: localIso("2030-03-05T10:30"),
    endsAt: localIso("2030-03-05T11:15"),
    status: "BOOKED",
    source: "PRACTICE",
    paymentStatus: "PAID",
    confirmedPrice: 400,
    notes: "Crown on 11, filling on 36.",
    acts: [
      { id: crown._id, teeth: "11, 12" },
      { id: filling._id, teeth: "36" },
    ],
  });
  expect(items[0]).not.toHaveProperty("date");
});

test("editing an appointment shows the stored values and saves the changes", async ({ page, admin }) => {
  const { crown, patient } = await setUp(admin);
  const appointment = await admin.createAppointment(patient.medicalHistoryId, {
    startsAt: localIso("2030-01-10T09:00"),
    endsAt: localIso("2030-01-10T10:00"),
    notes: "Check-up and crown fitting.",
    paymentStatus: "PENDING",
    confirmedPrice: 300,
    acts: [{ id: crown._id, teeth: "21" }],
  });

  await openHistory(page, patient);
  await tableRows(page).first().getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { name: "Edit appointment", exact: true })).toBeVisible();

  await expect(page.getByRole("textbox", { name: "Appointment start" })).toHaveValue("2030-01-10T09:00");
  await expect(page.getByRole("combobox", { name: "Duration" })).toHaveValue("60");
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("BOOKED");
  await expect(page.getByRole("textbox", { name: "Appointment notes" })).toHaveValue("Check-up and crown fitting.");
  await expect(page.getByRole("radio", { name: "Pending" })).toBeChecked();
  await expect(page.getByRole("spinbutton", { name: "Total cost" })).toHaveValue("300");
  await expect(page.getByRole("combobox", { name: "Medical act 1" })).toHaveValue(crown._id);
  await expect(page.getByRole("textbox", { name: "Affected teeth 1" })).toHaveValue("21");

  await page.getByRole("textbox", { name: "Appointment start" }).fill("2030-03-05T14:00");
  await page.getByRole("combobox", { name: "Status" }).selectOption({ label: "Completed" });
  await page.getByRole("textbox", { name: "Appointment notes" }).fill("Crown fitted, follow-up in a month.");
  await page.getByRole("button", { name: "Save appointment" }).click();
  await expect(toast(page, "Successfully updated the appointment")).toBeVisible();

  await openHistory(page, patient);
  await expect(tableRows(page).first()).toContainText("Tue 5 Mar 2030");
  await expect(tableRows(page).first()).toContainText("14:00 to 15:00");
  await expect(tableRows(page).first()).toContainText("Completed");
  const stored = await admin.appointment(appointment._id);
  // The form keeps the one-hour duration with the new start.
  expect(stored).toMatchObject({
    startsAt: localIso("2030-03-05T14:00"),
    endsAt: localIso("2030-03-05T15:00"),
    status: "COMPLETED",
  });
  expect(stored).toMatchObject({
    notes: "Crown fitted, follow-up in a month.",
    paymentStatus: "PENDING",
    confirmedPrice: 300,
  });
});

test("deleting an appointment asks first and refreshes the list in place", async ({ page, admin }) => {
  const { crown, filling, patient } = await setUp(admin);
  const keep = await admin.createAppointment(patient.medicalHistoryId, {
    startsAt: localIso("2030-02-01T09:00"),
    notes: "Appointment that stays.",
    paymentStatus: "PAID",
    confirmedPrice: 120.5,
    acts: [{ id: filling._id }],
  });
  const remove = await admin.createAppointment(patient.medicalHistoryId, {
    startsAt: localIso("2030-03-05T11:00"),
    notes: "Appointment to delete.",
    paymentStatus: "FREE",
    confirmedPrice: 0,
    acts: [{ id: crown._id }],
  });

  await openHistory(page, patient);
  await expect(tableRows(page)).toHaveCount(2);
  // The list writes its query into the URL once loaded.
  await expect(page).toHaveURL(/[?&]page=1/);
  const url = page.url();
  const row = rowWith(page, "Tue 5 Mar 2030");

  const dismissed = answerNextConfirm(page, false);
  await row.getByRole("button", { name: "Delete" }).click();
  expect(await dismissed).toBe("Delete appointment of Tue 5 Mar 2030, 11:00? This cannot be undone.");
  await expect(tableRows(page)).toHaveCount(2);

  const reloaded = page.waitForResponse(
    (r) => r.request().method() === "GET" && r.url().includes(`/medical-histories/${patient.medicalHistoryId}`)
  );
  const accepted = answerNextConfirm(page, true);
  await row.getByRole("button", { name: "Delete" }).click();
  await accepted;
  await expect(toast(page, "Successfully deleted the appointment")).toBeVisible();
  await reloaded;
  await expect(tableRows(page)).toHaveCount(1);
  await expect(rowWith(page, "Fri 1 Feb 2030")).toBeVisible();
  expect(page.url()).toBe(url);

  expect((await admin.get(`/medical-histories/appointments/${remove._id}`)).status()).toBe(404);
  expect((await admin.get(`/medical-histories/appointments/${keep._id}`)).status()).toBe(200);
});
