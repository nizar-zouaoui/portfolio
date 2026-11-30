/**
 * GET /patients/matches (build step 6a): possible matches among the
 * practice's own patients for details someone gave in an online booking.
 * Suggestions only. Also the `medicalHistoryIds` filter of GET /patients.
 */
import { randomInt, randomUUID } from "node:crypto";
import {
  app,
  as,
  BASE,
  createPatient,
  fieldPaths,
  PRACTICE_B,
  request,
  uniqueLetters,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

import { MAX_MATCHES } from "helpers/patientMatching";

useTestDatabase();

const MATCHES = `${BASE}/patients/matches`;

/** A birth date no other test uses: a random day of a random year. */
const uniqueBirthDate = () => {
  const date = new Date(Date.UTC(1900 + randomInt(0, 100), 0, 1 + randomInt(0, 365)));
  return date.toISOString().slice(0, 10);
};
/** An 8-digit Tunisian mobile number unique enough for one test. */
const uniquePhone = () => `9${randomInt(1000000, 9999999)}`;
const hexId = () => randomUUID().replace(/-/g, "").slice(0, 24);

const matches = (query: Record<string, unknown>, header = as.DOCTOR()) =>
  request(app).get(MATCHES).query(query).set("Authorization", header);

type Match = { _id: string; matchedFields: string[] };
const idsOf = (body: Match[]) => body.map((match) => match._id);

describe("GET /patients/matches", () => {
  it("answers a patient that shares the birth date and the name, with its record and the matched fields", async () => {
    const birthDate = uniqueBirthDate();
    const name = `Amira ${uniqueLetters()}`;
    const patient = await createPatient({ fullName: name, birthDate, email: "amira@example.test" });

    const response = await matches({ fullName: name, birthDate, phoneNumber: "+216 11 111 111", email: "AMIRA@example.test" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        _id: patient._id.toString(),
        fullName: name,
        birthDate: `${birthDate}T00:00:00.000Z`,
        phoneNumber: patient.phoneNumber,
        email: "amira@example.test",
        medicalHistoryId: patient.medicalHistoryId,
        matchedFields: ["fullName", "birthDate", "email"],
      },
    ]);
  });

  it("answers a patient that shares the birth date and the phone, whatever the name", async () => {
    const birthDate = uniqueBirthDate();
    const phone = uniquePhone();
    const patient = await createPatient({ birthDate, phoneNumber: phone });

    const response = await matches({ fullName: "Someone Else", birthDate, phoneNumber: `+216 ${phone}` });

    expect(idsOf(response.body)).toEqual([patient._id.toString()]);
    expect(response.body[0].matchedFields).toEqual(["birthDate", "phoneNumber"]);
  });

  it("answers a patient that shares the phone and the name, whatever the birth date", async () => {
    const phone = uniquePhone();
    const name = `Karim ${uniqueLetters()}`;
    const patient = await createPatient({ fullName: name, phoneNumber: phone, birthDate: uniqueBirthDate() });

    const response = await matches({ fullName: name, birthDate: uniqueBirthDate(), phoneNumber: phone });

    expect(idsOf(response.body)).toEqual([patient._id.toString()]);
    expect(response.body[0].matchedFields).toEqual(["fullName", "phoneNumber"]);
  });

  it("never answers a patient that shares only one detail, or only the email", async () => {
    const birthDate = uniqueBirthDate();
    const phone = uniquePhone();
    const name = `Lina ${uniqueLetters()}`;
    await createPatient({ birthDate, email: "only@example.test" });
    await createPatient({ phoneNumber: phone, birthDate: uniqueBirthDate() });
    await createPatient({ fullName: name, birthDate: uniqueBirthDate() });

    const sameDate = await matches({ fullName: `Other ${uniqueLetters()}`, birthDate, email: "only@example.test" });
    const samePhone = await matches({ fullName: `Other ${uniqueLetters()}`, phoneNumber: phone, birthDate: uniqueBirthDate() });
    const sameName = await matches({ fullName: name, birthDate: uniqueBirthDate() });

    expect([sameDate.body, samePhone.body, sameName.body]).toEqual([[], [], []]);
  });

  it("normalises names: case, accents, spaces, hyphens, apostrophes, dots and word order", async () => {
    const birthDate = uniqueBirthDate();
    const tag = uniqueLetters();
    const patient = await createPatient({ fullName: `Éloïse Ben-Salah ${tag}`, birthDate });

    for (const fullName of [
      `eloise ben salah ${tag}`,
      `  ELOISE   BEN SALAH ${tag.toUpperCase()} `,
      `${tag} Ben Salah Éloïse`,
      `Eloise Ben'Salah ${tag}`,
      `Eloise Ben.Salah ${tag}`,
    ]) {
      const response = await matches({ fullName, birthDate });
      expect(idsOf(response.body), fullName).toEqual([patient._id.toString()]);
      expect(response.body[0].matchedFields).toEqual(["fullName", "birthDate"]);
    }
    expect((await matches({ fullName: `Eloise Ben Salah`, birthDate })).body).toEqual([]);
  });

  it("normalises phone numbers: spaces, signs, +216 or 00216 in front", async () => {
    const birthDate = uniqueBirthDate();
    const phone = uniquePhone();
    const patient = await createPatient({ phoneNumber: phone, birthDate });
    const spaced = `${phone.slice(0, 2)} ${phone.slice(2, 5)} ${phone.slice(5)}`;

    for (const phoneNumber of [phone, `+216 ${spaced}`, `00216${phone}`, `(+216) ${spaced}`, `216-${phone}`]) {
      const response = await matches({ phoneNumber, birthDate });
      expect(idsOf(response.body), phoneNumber).toEqual([patient._id.toString()]);
    }
    expect((await matches({ phoneNumber: phone.slice(1), birthDate })).body).toEqual([]);
  });

  it("finds a stored number written with +216 and spaces", async () => {
    const birthDate = uniqueBirthDate();
    const phone = uniquePhone();
    const name = `Sami ${uniqueLetters()}`;
    const patient = await createPatient({ fullName: name, phoneNumber: `+216 ${phone.slice(0, 2)} ${phone.slice(2)}`, birthDate: uniqueBirthDate() });

    const response = await matches({ fullName: name, phoneNumber: phone, birthDate });

    expect(idsOf(response.body)).toEqual([patient._id.toString()]);
  });

  it(`answers at most ${MAX_MATCHES}, best first`, async () => {
    const birthDate = uniqueBirthDate();
    const phone = uniquePhone();
    const name = `Nour ${uniqueLetters()}`;
    const all = await createPatient({ fullName: name, birthDate, phoneNumber: phone, email: "nour@example.test" });
    const three = await createPatient({ fullName: name.toUpperCase(), birthDate, phoneNumber: phone });
    const nameAndDate = await createPatient({ fullName: name, birthDate });
    await createPatient({ fullName: `Z ${uniqueLetters()}`, birthDate, phoneNumber: phone });
    for (let index = 0; index < 4; index++)
      await createPatient({ fullName: `Y ${uniqueLetters()}`, birthDate, phoneNumber: phone });

    const response = await matches({ fullName: name, birthDate, phoneNumber: phone, email: "nour@example.test" });

    expect(response.body).toHaveLength(MAX_MATCHES);
    expect(idsOf(response.body).slice(0, 3)).toEqual([
      all._id.toString(),
      three._id.toString(),
      nameAndDate._id.toString(),
    ]);
    expect(response.body[0].matchedFields).toEqual(["fullName", "birthDate", "phoneNumber", "email"]);
    expect(response.body[2].matchedFields).toEqual(["fullName", "birthDate"]);
    expect(response.body.slice(3).every((match: Match) => match.matchedFields.join() === "birthDate,phoneNumber")).toBe(true);
  });

  it("never answers a patient of another practice, and each practice gets its own", async () => {
    const birthDate = uniqueBirthDate();
    const name = `Hedi ${uniqueLetters()}`;
    const mine = await createPatient({ fullName: name, birthDate });
    const theirs = await createPatient({ fullName: name, birthDate, practiceId: PRACTICE_B });

    const fromA = await matches({ fullName: name, birthDate });
    const fromB = await matches({ fullName: name, birthDate }, as.DOCTOR(PRACTICE_B));

    expect(idsOf(fromA.body)).toEqual([mine._id.toString()]);
    expect(idsOf(fromB.body)).toEqual([theirs._id.toString()]);
    expect(JSON.stringify(fromA.body)).not.toContain(theirs.medicalHistoryId);
  });

  it("treats the input as text, never as a pattern or an operator", async () => {
    const birthDate = uniqueBirthDate();
    await createPatient({ fullName: `Rania ${uniqueLetters()}`, birthDate });

    const pattern = await matches({ fullName: ".*", birthDate });
    const operator = await request(app)
      .get(`${MATCHES}?fullName[$ne]=x&birthDate=${birthDate}`)
      .set("Authorization", as.DOCTOR());
    const array = await request(app)
      .get(`${MATCHES}?phoneNumber=1&phoneNumber=2`)
      .set("Authorization", as.DOCTOR());

    expect(pattern.body).toEqual([]);
    expect(operator.status).toBe(422);
    expect(fieldPaths(operator.body)).toEqual(["fullName"]);
    expect(array.status).toBe(422);
  });

  it.each([
    [{ birthDate: "1990-02-30" }, ["birthDate"]],
    [{ birthDate: "30/01/1990" }, ["birthDate"]],
    [{ phoneNumber: "call me" }, ["phoneNumber"]],
    [{ fullName: "x".repeat(101), birthDate: "1990-01-01" }, ["fullName"]],
    [{ fullName: "bad\u0000name", birthDate: "1990-01-01" }, ["fullName"]],
    [{ email: "x".repeat(255), birthDate: "1990-01-01" }, ["email"]],
    [{ fullName: "Only A Name" }, ["birthDate"]],
    [{}, ["birthDate"]],
  ])("answers 422 for %j naming %j", async (query, fields) => {
    const response = await matches(query);

    expect(response.status).toBe(422);
    expect([...new Set(fieldPaths(response.body))]).toEqual(fields);
  });

  it("answers 401 without a token, 403 without READ_ALL on patients or without a practice", async () => {
    const query = { birthDate: "1990-01-01" };
    const anonymous = await request(app).get(MATCHES).query(query);
    const user = await matches(query, as.USER());
    const noPractice = await matches(query, as.DOCTOR(null));
    const godNoPractice = await matches(query, as.GOD(null));

    expect([anonymous.status, user.status, noPractice.status, godNoPractice.status]).toEqual([401, 403, 403, 403]);
    expect(noPractice.body.message).toBe("No practice");
  });
});

describe("GET /patients?medicalHistoryIds=", () => {
  it("lists only the practice's patients of those medical histories", async () => {
    const first = await createPatient({ medicalHistoryId: hexId() });
    const second = await createPatient({ medicalHistoryId: hexId() });
    await createPatient({ medicalHistoryId: hexId() });
    const foreign = await createPatient({ medicalHistoryId: hexId(), practiceId: PRACTICE_B });

    const response = await request(app)
      .get(`${BASE}/patients`)
      .query({ medicalHistoryIds: `${first.medicalHistoryId}, ${second.medicalHistoryId},${foreign.medicalHistoryId}` })
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body.totalCount).toBe(2);
    expect(response.body.items.map((item: { _id: string }) => item._id).sort()).toEqual(
      [first._id.toString(), second._id.toString()].sort()
    );
  });

  it.each([[""], ["nope"], [`${"a".repeat(24)},`], [Array.from({ length: 101 }, () => hexId()).join(",")]])(
    "answers 422 naming medicalHistoryIds for %s",
    async (value) => {
      const response = await request(app)
        .get(`${BASE}/patients`)
        .query({ medicalHistoryIds: value })
        .set("Authorization", as.DOCTOR());

      expect(response.status).toBe(422);
      expect(fieldPaths(response.body)).toEqual(["medicalHistoryIds"]);
    }
  );

  it("answers 422 for a repeated parameter", async () => {
    const response = await request(app)
      .get(`${BASE}/patients?medicalHistoryIds=${hexId()}&medicalHistoryIds=${hexId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
  });

});
