/**
 * Proof, before any test runs, that the stack under test is the one this run
 * configured: each API writes to the run's own database on the test server,
 * and the Next app verifies tokens with the test secret. Any mismatch stops
 * the run with an explanation.
 *
 * The proof is positive: a document created through each API (through the
 * gateway, as the browser does) must be found in that API's run database on
 * 127.0.0.1:27018. An API connected anywhere else (for example the developer's
 * database from a `.env` file) would write there instead, and the check fails.
 */
import mongoose, { Connection } from "mongoose";

import {
  ApiName,
  apiUrl,
  databaseName,
  directAuthApiUrl,
  FIRST_PRACTICE_ID,
  gatewayOrigin,
  TEST_ADMIN,
} from "./config";
import { withTestServer } from "./db";
import { httpRequest } from "./http";

const fail = (message: string): never => {
  throw new Error(
    `ISOLATION GUARD FAILED: ${message}\n` +
      "The stack under test is not using the run's test configuration. No test was run.\n" +
      "Check that nothing overrides the variables set in e2e/src/stack.ts (appEnvironment)."
  );
};

/** Finds a document by _id in any collection of one database. */
const findById = async (connection: Connection, database: string, id: string) => {
  const db = connection.useDb(database).db!;
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    const ids: unknown[] = [id];
    if (mongoose.isValidObjectId(id)) ids.push(new mongoose.Types.ObjectId(id));
    const found = await db.collection(name).findOne({ _id: { $in: ids as never[] } });
    if (found) return { collection: name, document: found };
  }
  return undefined;
};

type LoginTokens = { accessToken: string; refreshToken: string };

/** The seeded administrator's login (the password as typed). */
export const adminLogin = async (): Promise<LoginTokens> => {
  const res = await httpRequest(`${directAuthApiUrl()}/auth/auth/classic/login`, {
    method: "POST",
    body: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
  });
  if (res.status !== 200)
    return fail(
      `the seeded test administrator cannot log in (HTTP ${res.status}). The auth API did not seed ` +
        "it, so it is not running on the run's empty auth database."
    );
  return res.json<LoginTokens>();
};

const expectIn = async (
  connection: Connection,
  runId: string,
  api: ApiName,
  id: string,
  what: string
) => {
  const database = databaseName(runId, api);
  const found = await findById(connection, database, id);
  if (!found)
    fail(`${what} (id ${id}) created through the ${api} API is not in the test database ${database}`);
  return found!;
};

export const runIsolationGuard = async (runId: string): Promise<void> => {
  const admin = await adminLogin();
  const auth = { authorization: `Bearer ${admin.accessToken}` };
  const marker = `e2e-guard-${runId}`;

  // Auth API: a sign-up lands in the run's auth database.
  const signUp = await httpRequest(`${directAuthApiUrl()}/auth/auth/classic/sign-up`, {
    method: "POST",
    body: {
      email: `${marker}@example.test`,
      username: marker,
      password: marker,
    },
  });
  if (signUp.status !== 200 && signUp.status !== 201)
    fail(`guard sign-up answered HTTP ${signUp.status}: ${signUp.body}`);
  const { userId } = JSON.parse(
    Buffer.from(signUp.json<{ accessToken: string }>().accessToken.split(".")[1], "base64url").toString()
  ) as { userId: string };

  // Medical-histories API: an act.
  const act = await httpRequest(`${apiUrl()}/medical-histories/acts`, {
    method: "POST",
    headers: auth,
    body: { name: marker, description: "Isolation guard act, deleted again.", price: 1 },
  });
  if (act.status !== 201 && act.status !== 200) fail(`guard act answered HTTP ${act.status}: ${act.body}`);

  // Patients API: a patient (which also creates a medical history through the gateway).
  const patient = await httpRequest(`${apiUrl()}/patients/patients`, {
    method: "POST",
    headers: auth,
    body: { fullName: "Guard Patient", birthDate: "1990-01-01", phoneNumber: "20123456" },
  });
  if (patient.status !== 201 && patient.status !== 200)
    fail(`guard patient answered HTTP ${patient.status}: ${patient.body}`);

  // Practices API: the administrator (seeded in the first practice) writes a
  // marker phone number on its own practice; it is cleared again below.
  const practiceMarker = `+216 ${Date.now() % 100_000_000}`;
  const practice = await httpRequest(`${apiUrl()}/practices/practices/mine`, {
    method: "PATCH",
    headers: auth,
    body: { phoneNumber: practiceMarker },
  });
  if (practice.status !== 200)
    fail(`guard practice change answered HTTP ${practice.status}: ${practice.body}`);

  await withTestServer(async (connection) => {
    await expectIn(connection, runId, "auth", userId, "the guard account");

    const practices = connection.useDb(databaseName(runId, "practices")).collection("practices");
    const storedPractice = await practices.findOne({
      _id: new mongoose.Types.ObjectId(FIRST_PRACTICE_ID),
    });
    if (storedPractice?.phoneNumber !== practiceMarker)
      fail(`the first practice changed through the practices API is not in ${databaseName(runId, "practices")}`);

    const acts = connection.useDb(databaseName(runId, "medical_histories")).collection("acts");
    const storedAct = await acts.findOne({ name: marker });
    if (!storedAct) fail(`the guard act is not in ${databaseName(runId, "medical_histories")}`);

    const patients = connection.useDb(databaseName(runId, "patients")).collection("patients");
    const storedPatient = await patients.findOne({ fullName: "Guard Patient" });
    if (!storedPatient) fail(`the guard patient is not in ${databaseName(runId, "patients")}`);
    await expectIn(
      connection,
      runId,
      "medical_histories",
      String(storedPatient!.medicalHistoryId),
      "the guard patient's medical history"
    );

    // Leave the lists empty for the tests: archive the guard act and patient
    // (DELETE archives them, which takes them out of the lists) and delete
    // the account.
    const clearPhone = await httpRequest(`${apiUrl()}/practices/practices/mine`, {
      method: "PATCH",
      headers: auth,
      body: { phoneNumber: "" },
    });
    if (clearPhone.status !== 200) fail(`could not reset the first practice: HTTP ${clearPhone.status}`);
    for (const [url, label] of [
      [`${apiUrl()}/medical-histories/acts/${storedAct!._id}`, "act"],
      [`${apiUrl()}/patients/patients/${storedPatient!._id}`, "patient"],
      [`${apiUrl()}/auth/users/${userId}`, "account"],
    ] as const) {
      const res = await httpRequest(url, { method: "DELETE", headers: auth });
      if (res.status >= 300) fail(`could not remove the guard ${label}: HTTP ${res.status} ${res.body}`);
    }
  });

  // Next app: it signs the administrator in at the auth API (the login
  // route takes credentials, never tokens) and accepts the token it got,
  // signed with the test secret, so visiting /login redirects home.
  const session = await httpRequest(`${gatewayOrigin()}/api/session`, {
    method: "POST",
    headers: { origin: gatewayOrigin() },
    body: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
  });
  if (session.status !== 200)
    fail(`the client app's login answered HTTP ${session.status}: ${session.body}`);
  const setCookies = ([] as string[])
    .concat(session.headers["set-cookie"] ?? [])
    .map((cookie) => cookie.split(";")[0]);
  const cookies = setCookies.join("; ");
  const csrf = setCookies.find((cookie) => cookie.startsWith("__Host-CSRF_TOKEN="))?.slice("__Host-CSRF_TOKEN=".length);
  const login = await httpRequest(`${gatewayOrigin()}/login`, { headers: { cookie: cookies } });
  if (login.status < 300 || login.status >= 400 || new URL(String(login.headers.location), gatewayOrigin()).pathname !== "/")
    fail(
      `the client app did not accept a token signed with the test JWT secret (GET /login answered ` +
        `HTTP ${login.status}); its JWT_SECRET_KEY is not the test value`
    );

  // These guard sessions are not used again: end them.
  await httpRequest(`${gatewayOrigin()}/api/session`, {
    method: "DELETE",
    headers: { cookie: cookies, origin: gatewayOrigin(), "x-csrf-token": csrf ?? "" },
  });
  await httpRequest(`${directAuthApiUrl()}/auth/auth/logout`, {
    method: "POST",
    body: { refreshToken: admin.refreshToken },
  });
};
