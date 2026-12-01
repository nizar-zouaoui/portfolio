/**
 * Practice isolation through the gateway (build step 2b): a doctor of a
 * second practice cannot see or open a patient, an act, a medical history or
 * an appointment of the first practice, in the dashboard or through the APIs;
 * a doctor in no practice sees the No practice notice.
 *
 * There is no route that creates a practice yet, so the second practice is
 * written straight into this run's practices database.
 */
import { Api, decodeToken } from "./support/api";
import { newAccount, tunisianPhone, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { searchList } from "./support/ui";
import { FIRST_PRACTICE_ID } from "../src/config";
import { runCollection, toObjectId, withTestServer } from "../src/db";

const DESCRIPTION = "Standard procedure, about thirty minutes.";

/** Inserts a practice into the run's practices database and answers its id. */
const insertPractice = async (name: string) => {
  const _id = toObjectId(
    // 24 hex characters, never the first practice's id.
    `${Date.now().toString(16)}${Math.floor(Math.random() * 0xffffff).toString(16)}`.padEnd(24, "0").slice(0, 24)
  );
  const now = new Date();
  await withTestServer((connection) =>
    runCollection(connection, "practices", "practices").insertOne({
      _id,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    })
  );
  return _id.toString();
};

/** A new DOCTOR account placed by the administrator in `practiceId` (or in none). */
const newDoctor = async (admin: Api, label: string, practiceId: string | null) => {
  const account = newAccount(label);
  const anonymous = await Api.create();
  const { userId } = await anonymous.signUp(account);
  await admin.assignRole(userId, "DOCTOR");
  if (practiceId) await admin.setPractice(userId, practiceId);
  const token = await anonymous.login(account.email, account.password);
  await anonymous.dispose();
  return { ...account, userId, token };
};

test("a doctor of another practice cannot see or open the first practice's patients, acts and appointments", async ({
  page,
  admin,
  signIn,
}) => {
  const word = uniqueWord();

  // Practice A (the first practice): the administrator's data.
  const act = await admin.createAct({ name: `Veneer ${word}`, description: DESCRIPTION, price: 410 });
  const patient = await admin.createPatient({
    fullName: `Nour ${word}`,
    phoneNumber: tunisianPhone(),
    birthDate: "1979-04-04",
  });
  const appointment = await admin.createAppointment(patient.medicalHistoryId, {
    startsAt: "2999-06-01T08:00:00.000Z",
    paymentStatus: "PENDING",
    confirmedPrice: 410,
    acts: [{ id: act._id, teeth: "21" }],
  });

  // Practice B and its doctor.
  const practiceB = await insertPractice(`Second ${word} Practice`);
  const doctorB = await newDoctor(admin, "doctor-b", practiceB);
  expect(decodeToken(doctorB.token).practiceId).toBe(practiceB);
  const asB = await Api.create(doctorB.token);

  await test.step("the APIs list and count nothing of practice A for B", async () => {
    expect((await asB.findPatients(word)).totalCount).toBe(0);
    expect((await asB.findActs(word)).totalCount).toBe(0);
  });

  await test.step("the APIs answer 404 to B for each of A's documents, as for a missing one", async () => {
    for (const path of [
      `/patients/patients/${patient._id}`,
      `/medical-histories/acts/${act._id}`,
      `/medical-histories/medical-histories/${patient.medicalHistoryId}`,
      `/medical-histories/appointments/${appointment._id}`,
    ]) {
      const response = await asB.get(path);
      expect(response.status(), `GET ${path}`).toBe(404);
    }
    expect((await asB.patch(`/patients/patients/${patient._id}`, { fullName: `Taken ${word}` })).status()).toBe(404);
    expect((await asB.delete(`/medical-histories/acts/${act._id}`)).status()).toBe(404);
    expect((await asB.delete(`/medical-histories/appointments/${appointment._id}`)).status()).toBe(404);
    expect((await asB.delete(`/patients/patients/${patient._id}`)).status()).toBe(404);
  });

  await test.step("nothing of practice A changed", async () => {
    expect(await admin.findPatient(patient.fullName)).toMatchObject({ _id: patient._id });
    expect(await admin.findAct(act.name)).toMatchObject({ _id: act._id, price: 410 });
    expect(await admin.appointment(appointment._id)).toMatchObject({ _id: appointment._id });
  });

  await test.step("B may use the same patient identity and act name, in its own practice", async () => {
    await asB.createAct({ name: act.name, description: DESCRIPTION, price: 99 });
    const own = await asB.createPatient({
      fullName: patient.fullName,
      phoneNumber: patient.phoneNumber,
      birthDate: "1979-04-04",
    });
    expect(own._id).not.toBe(patient._id);
    // Its medical history was created in practice B (the service token carries B).
    expect((await asB.appointments(own.medicalHistoryId)).totalCount).toBe(0);
    // A's act cannot be booked in B's history.
    const refused = await asB.post(`/medical-histories/appointments/${own.medicalHistoryId}`, {
      startsAt: "2999-06-02T08:00:00.000Z",
      paymentStatus: "PENDING",
      confirmedPrice: 1,
      acts: [{ id: act._id }],
    });
    expect(refused.status()).toBe(422);
    // A still sees only its own patient and act under that name.
    expect((await admin.findPatients(word)).items.map((p) => p._id)).toEqual([patient._id]);
    expect((await admin.findAct(act.name)).price).toBe(410);
  });

  await test.step("in the dashboard, B's lists do not show A's patient or act", async () => {
    await signIn(doctorB.token);
    await page.goto("/dashboard/patients");
    await expect(page.getByRole("heading", { name: "Patients", exact: true })).toBeVisible();
    await searchList(page, `Nour ${word}`);
    // Only B's own patient of that name: one row, and not A's id.
    await expect(page.getByText("1 patient", { exact: true })).toBeVisible();
    await expect(page.getByText(`ID: ${patient._id.slice(-8)}`)).toHaveCount(0);

    await page.goto("/dashboard/acts");
    await expect(page.getByRole("heading", { name: "Acts", exact: true })).toBeVisible();
    await searchList(page, act.name);
    await expect(page.getByRole("row").filter({ hasText: "410" })).toHaveCount(0);
    await expect(page.getByRole("row").filter({ hasText: act.name })).toHaveCount(1);
  });

  await asB.dispose();
});

test("a doctor in no practice sees the No practice notice and the APIs answer 403", async ({
  page,
  admin,
  signIn,
}) => {
  const doctor = await newDoctor(admin, "no-practice", null);
  expect(decodeToken(doctor.token)).not.toHaveProperty("practiceId");

  await test.step("the clinical APIs refuse the token with 403 No practice", async () => {
    const api = await Api.create(doctor.token);
    for (const path of ["/patients/patients", "/medical-histories/acts"]) {
      const response = await api.get(path);
      expect(response.status(), `GET ${path}`).toBe(403);
      expect((await response.json()).message).toBe("No practice");
    }
    await api.dispose();
  });

  await test.step("the dashboard shows the notice instead of the clinical pages", async () => {
    await signIn(doctor.token);
    for (const path of ["/dashboard/patients", "/dashboard/acts"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "No practice" })).toBeVisible();
      await expect(page.getByText(/Your account is not in a practice yet/)).toBeVisible();
    }
    // The sidebar still offers the sections.
    await expect(page.getByRole("link", { name: "Patients", exact: true }).first()).toBeVisible();
  });

  await test.step("once placed in a practice, the same account sees its pages", async () => {
    await admin.setPractice(doctor.userId, FIRST_PRACTICE_ID);
    const anonymous = await Api.create();
    const token = await anonymous.login(doctor.email, doctor.password);
    await anonymous.dispose();
    await signIn(token);
    await page.goto("/dashboard/patients");
    await expect(page.getByRole("heading", { name: "Patients", exact: true })).toBeVisible();
  });
});
