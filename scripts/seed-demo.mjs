/**
 * Demo data for a developer's own running stack: `pnpm seed:demo`, while
 * `pnpm start` runs. It fills the development database with one busy
 * practice, a second small one, two more dentist applications and a few
 * patient accounts, so every feature of both apps has something to show.
 *
 * Everything goes through the APIs on their own local ports, exactly as the
 * apps call them: nothing is written to the database directly, and addresses
 * are confirmed with the link from the confirmation email in the development
 * mail catcher. The administrator is the root account of the root `.env`
 * (USER_EMAIL, USER_PASSWORD), which `pnpm seed:demo` loads; this file never
 * reads a `.env` itself and never prints a password or a token.
 *
 * The demo accounts share one password, made at the first run and written
 * with the accounts to `demo-accounts.local.md` (git-ignored). Running it
 * again adds only what is missing. Dates are relative to the day it runs.
 */
import { randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ACCOUNTS_FILE = path.join(REPO_ROOT, "demo-accounts.local.md");

/** The APIs of `pnpm start`, on this computer only. */
const API = {
  auth: "http://localhost:4001",
  patients: "http://localhost:4005",
  "medical-histories": "http://localhost:4006",
  practices: "http://localhost:4007",
};
/** The development mail catcher (Mailpit of dev-env/docker-compose.yml). */
const MAIL_API = "http://127.0.0.1:8025/api/v1";

const TIME_ZONE = "Africa/Tunis";
const DAY = 24 * 60 * 60 * 1000;

const log = (message) => console.log(`  ${message}`);

// ------------------------------------------------------------------ dates ---

/** The local date in Tunis `offset` days from today, as YYYY-MM-DD. */
const tunisDate = (offset) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(Date.now() + offset * DAY));

const isSunday = (offset) => new Date(`${tunisDate(offset)}T12:00:00Z`).getUTCDay() === 0;

/**
 * The offset in days of the nth day the practice is open (not a Sunday)
 * after today, or before it for a negative n; 0 is today itself.
 */
const openDay = (n) => {
  let offset = 0;
  for (let left = Math.abs(n); left > 0; ) {
    offset += Math.sign(n);
    if (!isSunday(offset)) left--;
  }
  return offset;
};

/** Tunis is UTC+1 all year: "09:30" there is "08:30Z". */
const tunisInstant = (offset, time, minutes = 0) => {
  const [hours, mins] = time.split(":").map(Number);
  const start = Date.parse(`${tunisDate(offset)}T00:00:00Z`) + ((hours - 1) * 60 + mins + minutes) * 60_000;
  return new Date(start).toISOString();
};

// ------------------------------------------------------------------- http ---

const urlFor = (apiPath) => {
  const origin = API[apiPath.split("/")[1]];
  if (!origin) throw new Error(`no API for ${apiPath}`);
  return `${origin}/api/v1${apiPath}`;
};

const send = async (method, apiPath, { token, body, query } = {}) => {
  const url = new URL(urlFor(apiPath));
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, String(value));
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body !== undefined && { "content-type": "application/json" }),
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(`${url.origin} does not answer. Start the app with "pnpm start" and run this again.`);
  }
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  return { status: response.status, ok: response.ok, data, text };
};

/** What a failed call answered. Never the body of a sign-in route: it can repeat what was sent. */
const failure = (method, apiPath, answer) =>
  apiPath.startsWith("/auth/auth/")
    ? `${method} ${apiPath} answered ${answer.status}`
    : `${method} ${apiPath} answered ${answer.status}: ${answer.text.slice(0, 300)}`;

class Session {
  constructor(tokens) {
    this.tokens = tokens;
  }

  /** What the access token says about the account. */
  get claims() {
    return JSON.parse(Buffer.from(this.tokens.accessToken.split(".")[1], "base64url").toString("utf8"));
  }

  async renew() {
    const answer = await send("POST", "/auth/auth/refresh", { body: { refreshToken: this.tokens.refreshToken } });
    if (!answer.ok) throw new Error(failure("POST", "/auth/auth/refresh", answer));
    this.tokens = { ...this.tokens, ...answer.data, refreshToken: answer.data.refreshToken ?? this.tokens.refreshToken };
  }

  /** The raw answer; renews the session once after a 401. */
  async call(method, apiPath, options = {}) {
    const answer = await send(method, apiPath, { ...options, token: this.tokens.accessToken });
    if (answer.status !== 401) return answer;
    await this.renew();
    return send(method, apiPath, { ...options, token: this.tokens.accessToken });
  }

  /** The answer's JSON; any refusal stops the run. */
  async must(method, apiPath, options) {
    const answer = await this.call(method, apiPath, options);
    if (!answer.ok) throw new Error(failure(method, apiPath, answer));
    return answer.data;
  }
}

const login = async (email, password) => {
  const answer = await send("POST", "/auth/auth/classic/login", { body: { email, password } });
  return answer.ok ? new Session(answer.data) : undefined;
};

// ------------------------------------------------------------------- mail ---

const mail = async (mailPath) => {
  let response;
  try {
    response = await fetch(`${MAIL_API}${mailPath}`);
  } catch {
    throw new Error(`The development mail catcher does not answer at ${MAIL_API}. Start it (dev-env/README.md).`);
  }
  if (!response.ok) throw new Error(`The development mail catcher answered ${response.status} on ${mailPath}`);
  return response.json();
};

const CONFIRMATION_TOKEN = /\/confirm-email#token=([A-Za-z0-9_-]{43})/;

/** The token of the newest confirmation link sent to `address`, once it has arrived. */
const confirmationToken = async (address, timeoutMs) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const { messages } = await mail(`/search?query=${encodeURIComponent(`to:"${address}"`)}&limit=20`);
    for (const summary of messages ?? []) {
      if (!summary.To?.some((to) => to.Address.toLowerCase() === address.toLowerCase())) continue;
      const message = await mail(`/message/${summary.ID}`);
      const match = CONFIRMATION_TOKEN.exec(`${message.Text ?? ""}\n${message.HTML ?? ""}`);
      if (match) return match[1];
    }
    if (Date.now() > deadline) return undefined;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
};

/** Confirms the account's address with the link of its confirmation email. */
const confirmAddress = async (session, email) => {
  let token = await confirmationToken(email, 15_000);
  if (!token) {
    // An account of an earlier run whose email is gone: ask for the link again.
    await session.call("POST", "/auth/auth/email/resend", { body: {} });
    token = await confirmationToken(email, 15_000);
  }
  if (!token)
    throw new Error(
      `No confirmation email for ${email} reached the development mail catcher (${MAIL_API}). ` +
        "Check that the notifications API sends to it (SMTP settings in its .env)."
    );
  const answer = await send("POST", "/auth/auth/email/confirm", { body: { token } });
  if (!answer.ok) throw new Error(failure("POST", "/auth/auth/email/confirm", answer));
};

// --------------------------------------------------------------- accounts ---

/** The demo password: the one of an earlier run, or a new one. */
const demoPassword = () => {
  if (existsSync(ACCOUNTS_FILE)) {
    const match = /^Password: `(.+)`$/m.exec(readFileSync(ACCOUNTS_FILE, "utf8"));
    if (match) return match[1];
  }
  const letters = "abcdefghijkmnpqrstuvwxyz";
  let word = "";
  for (let i = 0; i < 8; i++) word += letters[randomInt(letters.length)];
  return `Demo-${word}-${String(randomInt(10_000)).padStart(4, "0")}!`;
};

/**
 * The account's session: signs it up, or signs in when an earlier run made
 * it. Its address is confirmed unless `confirm` is false.
 */
const ensureAccount = async ({ email, username }, password, { confirm = true } = {}) => {
  // Signing in first: a second run then uses none of the hour's sign-ups.
  let session = await login(email, password);
  if (!session) {
    const signUp = await send("POST", "/auth/auth/classic/sign-up", { body: { email, username, password } });
    if (signUp.status === 429)
      throw new Error(
        "Too many sign-ups from this computer in the last hour (the auth API allows 10). " +
          "Wait and run this again: what was made so far stays."
      );
    if (!signUp.ok)
      throw new Error(
        `Could not sign in to ${email} or create it (sign-up answered ${signUp.status}). ` +
          `If ${path.basename(ACCOUNTS_FILE)} was deleted after an earlier run, the demo accounts still have their old password.`
      );
    session = new Session(signUp.data);
  }
  if (confirm && !session.claims.emailConfirmed) {
    await confirmAddress(session, email);
    session = (await login(email, password)) ?? session;
    if (!session.claims.emailConfirmed) throw new Error(`${email} is still not confirmed`);
  }
  return session;
};

const address = (city, street = "12 Avenue Habib Bourguiba", postalCode = "1000") => ({
  street,
  postalCode,
  city,
  country: "Tunisia",
});

/** The account's own application, sent if it has none yet. */
const ensureApplication = async (session, application) => {
  const mine = await session.must("GET", "/practices/applications/mine");
  return mine[0] ?? (await session.must("POST", "/practices/applications", { body: application }));
};

/** An approved dentist in their own practice; the session carries the role. */
const ensureDentist = async (admin, account, password, application) => {
  const session = await ensureAccount(account, password);
  if (session.claims.role?.name === "DOCTOR" && session.claims.practiceId) return session;
  const sent = await ensureApplication(session, application);
  if (sent.status !== "APPROVED") {
    const approved = await admin.must("POST", `/practices/applications/${sent._id}/approve`);
    if (approved.status !== "APPROVED" || !approved.roleGranted)
      throw new Error(`The application of ${account.email} was not approved`);
  }
  // A new sign-in carries the role and the practice.
  const doctor = await login(account.email, password);
  if (doctor?.claims.role?.name !== "DOCTOR") throw new Error(`${account.email} did not become a dentist`);
  return doctor;
};

// ------------------------------------------------------------ practice data ---

const findByName = async (session, apiPath, field, name) => {
  for (const archived of [undefined, "true"]) {
    const { items } = await session.must("GET", apiPath, {
      query: { keyword: name, limit: 100, ...(archived && { archived }) },
    });
    const found = items.find((item) => item[field] === name);
    if (found) return found;
  }
  return undefined;
};

const ensureAct = async (session, { bookable, archived, ...act }) => {
  const apiPath = "/medical-histories/acts";
  let found = await findByName(session, apiPath, "name", act.name);
  if (!found) {
    await session.must("POST", apiPath, { body: act });
    found = await findByName(session, apiPath, "name", act.name);
    if (bookable) await session.must("PATCH", `${apiPath}/${found._id}`, { body: { bookableOnline: true } });
    if (archived) await session.must("DELETE", `${apiPath}/${found._id}`);
  }
  return found;
};

const ensurePatient = async (session, { archived, ...patient }) => {
  const apiPath = "/patients/patients";
  let found = await findByName(session, apiPath, "fullName", patient.fullName);
  if (!found) {
    await session.must("POST", apiPath, { body: patient });
    found = await findByName(session, apiPath, "fullName", patient.fullName);
    if (archived) await session.must("DELETE", `${apiPath}/${found._id}`);
  }
  return found;
};

const PATIENTS = [
  { key: "leila", fullName: "Leila Trabelsi", phoneNumber: "21234567", birthDate: "1988-03-14", email: "leila.trabelsi@example.test" },
  { key: "karim", fullName: "Karim Mansour", phoneNumber: "22345678", birthDate: "1975-11-02" },
  { key: "sonia", fullName: "Sonia Jebali", phoneNumber: "23456789", birthDate: "1994-07-21", email: "sonia.jebali@example.test" },
  { key: "youssef", fullName: "Youssef Khelifi", phoneNumber: "24567890", birthDate: "2001-01-30" },
  { key: "ines", fullName: "Ines Gharbi", phoneNumber: "25678901", birthDate: "1982-09-09" },
  { key: "mehdi", fullName: "Mehdi Ben Ali", phoneNumber: "26789012", birthDate: "1969-05-17" },
  { key: "nour", fullName: "Nour Hamdi", phoneNumber: "27890123", birthDate: "2010-12-05" },
  { key: "rania", fullName: "Rania Bouazizi", phoneNumber: "28901234", birthDate: "1991-04-26" },
  { key: "amine", fullName: "Mohamed Amine Ben Abdelkader El Ouaer", phoneNumber: "29012345", birthDate: "1979-08-08", email: "mohamed.amine.el.ouaer@example.test" },
  { key: "salma", fullName: "Salma Dridi", phoneNumber: "53123456", birthDate: "1986-10-03" },
  { key: "hatem", fullName: "Hatem Cherif", phoneNumber: "20123456", birthDate: "1965-02-11", archived: true },
  // Also has an account (demo.nadia): the profile there matches this record.
  { key: "nadia", fullName: "Nadia Ferchichi", phoneNumber: "52123456", birthDate: "1990-04-17" },
];

const ACTS = [
  { key: "checkup", name: "Check-up and cleaning", description: "A routine check of the teeth and gums with a scale and polish.", price: 40, durationMinutes: 30, bookable: true },
  { key: "filling", name: "Filling", description: "Removal of decay and a tooth-coloured composite filling.", price: 70, durationMinutes: 60, bookable: true },
  { key: "root", name: "Root canal treatment", description: "Treatment of an infected tooth root, one or two sessions.", price: 250, durationMinutes: 90 },
  { key: "whitening", name: "Teeth whitening", description: "Professional whitening in the chair, about one hour.", price: 180, durationMinutes: 60 },
  { key: "varnish", name: "Fluoride varnish (old price list)", description: "A fluoride varnish for children, replaced by the new check-up.", price: 15, durationMinutes: 15, archived: true },
];

/** [patient, open day, time, minutes, status, payment, price, acts as [key, teeth?], notes?] */
const APPOINTMENTS = [
  // Leila has one appointment of every status.
  ["leila", -26, "10:00", 60, "COMPLETED", "PAID", 140, [["filling", "26"], ["filling", "27"]], "Two fillings, upper left. Local anaesthetic, no complications."],
  ["leila", -12, "11:00", 30, "COMPLETED", "FREE", 0, [["checkup"]], "Control visit after the fillings."],
  ["leila", -6, "15:00", 30, "NO_SHOW", "PENDING", 40, [["checkup"]]],
  ["leila", -3, "09:30", 30, "CANCELLED", "PENDING", 40, [["checkup"]], "Patient called to cancel."],
  ["leila", 2, "14:00", 60, "BOOKED", "PENDING", 70, [["filling", "36"]], "Filling on 36."],
  ["karim", -9, "10:00", 90, "COMPLETED", "PAID", 250, [["root", "46"]], "First session of the root canal on 46."],
  ["karim", 1, "10:00", 90, "BOOKED", "PENDING", 250, [["root", "46"]], "Second session of the root canal."],
  ["karim", 5, "11:00", 30, "BOOKED", "PENDING", 40, [["checkup"]], "Control after the root canal."],
  ["sonia", 0, "09:30", 30, "COMPLETED", "PAID", 40, [["checkup"]]],
  ["sonia", 2, "11:30", 60, "BOOKED", "PAID", 180, [["whitening"]]],
  ["youssef", -8, "14:00", 60, "COMPLETED", "PAID", 70, [["filling", "14"]]],
  ["youssef", 1, "15:30", 60, "BOOKED", "PENDING", 70, [["filling", "15"]], "Filling on 15."],
  ["ines", -2, "16:00", 30, "COMPLETED", "PENDING", 40, [["checkup"]]],
  ["ines", 3, "11:00", 60, "BOOKED", "PENDING", 180, [["whitening"]]],
  ["mehdi", 0, "16:30", 60, "BOOKED", "PENDING", 70, [["filling", "16"]], "Filling on 16."],
  ["mehdi", 3, "15:00", 30, "BOOKED", "PENDING", 40, [["checkup"]]],
  ["nour", -10, "16:00", 30, "NO_SHOW", "PENDING", 40, [["checkup"]]],
  ["nour", 4, "16:00", 30, "BOOKED", "PENDING", 40, [["checkup"]], "Comes with a parent."],
  ["rania", -4, "12:00", 30, "COMPLETED", "PENDING", 40, [["checkup"]]],
  ["rania", 1, "14:00", 30, "BOOKED", "PENDING", 40, [["checkup"]]],
  ["nadia", -17, "12:00", 60, "COMPLETED", "PAID", 70, [["filling", "36"]], "Private note: nervous, offer a break."],
];

const fillPractice = async (doctor) => {
  log("working hours, booking settings, a closed day and the public profile");
  await doctor.must("PUT", "/medical-histories/availability/mine", {
    body: { rules: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "17:00" })) },
  });
  await doctor.must("PUT", "/medical-histories/booking-settings", {
    body: { timezone: TIME_ZONE, horizonDays: 60, minNoticeMinutes: 120, cancellationDeadlineHours: 24, onlineBookingEnabled: true },
  });
  const closedPeriods = await doctor.must("GET", "/medical-histories/availability/mine/exceptions");
  if (Array.isArray(closedPeriods) && closedPeriods.length === 0) {
    const closed = tunisDate(openDay(8));
    await doctor.must("POST", "/medical-histories/availability/mine/exceptions", {
      body: { fromDate: closed, toDate: closed, reason: "Training day" },
    });
  }
  const profile = await doctor.must("PUT", "/practices/doctor-profiles/mine", {
    body: {
      displayName: "Amira Ben Salah",
      title: "Dr.",
      specialities: ["General dentistry", "Orthodontics"],
      languages: ["French", "Arabic", "English"],
      bio: "Gentle, careful dentistry for the whole family. Thirteen years of practice in Tunis, with a particular interest in children's first visits and in orthodontic care for teenagers.",
      isListed: true,
    },
  });

  log("acts, patients and appointments");
  const acts = {};
  for (const { key, ...act } of ACTS) acts[key] = await ensureAct(doctor, act);
  const patients = {};
  for (const { key, ...patient } of PATIENTS) patients[key] = await ensurePatient(doctor, patient);

  // A patient's appointments are added once: when the record has none yet.
  const empty = {};
  for (const [who, day, time, minutes, status, paymentStatus, price, actList, notes] of APPOINTMENTS) {
    const history = patients[who].medicalHistoryId;
    if (empty[who] === undefined) {
      const { totalCount } = await doctor.must("GET", `/medical-histories/medical-histories/${history}`, { query: { limit: 1 } });
      empty[who] = totalCount === 0;
    }
    if (!empty[who]) continue;
    const offset = openDay(day);
    await doctor.must("POST", `/medical-histories/appointments/${history}`, {
      body: {
        startsAt: tunisInstant(offset, time),
        endsAt: tunisInstant(offset, time, minutes),
        status,
        paymentStatus,
        confirmedPrice: price,
        ...(notes && { notes }),
        acts: actList.map(([key, teeth]) => ({ id: acts[key]._id, ...(teeth && { teeth }) })),
      },
    });
  }
  return { acts, patients, slug: profile.slug };
};

const fillSecondPractice = async (doctor) => {
  await doctor.must("PUT", "/medical-histories/availability/mine", {
    body: { rules: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startTime: "08:30", endTime: "16:30" })) },
  });
  await doctor.must("PUT", "/medical-histories/booking-settings", {
    body: { timezone: TIME_ZONE, horizonDays: 30, minNoticeMinutes: 60, cancellationDeadlineHours: 12, onlineBookingEnabled: true },
  });
  await doctor.must("PUT", "/practices/doctor-profiles/mine", {
    body: {
      displayName: "Hedi Mejri",
      title: "Dr.",
      specialities: ["General dentistry", "Implantology"],
      languages: ["French", "Arabic"],
      bio: "A new practice in the centre of Sfax. Consultations, scaling and implant advice, with early morning appointments.",
      isListed: true,
    },
  });
  await ensureAct(doctor, { name: "Consultation", description: "A first visit: examination and advice.", price: 30, durationMinutes: 30, bookable: true });
  await ensureAct(doctor, { name: "Scaling", description: "Removal of tartar, with a polish.", price: 50, durationMinutes: 60, bookable: true });
};

// --------------------------------------------------------- online bookings ---

const NADIA = { fullName: "Nadia Ferchichi", birthDate: "1990-04-17", phoneNumber: "+216 52 123 456" };
const OMAR = { fullName: "Omar Zouari", birthDate: "1983-06-30", phoneNumber: "+216 54 987 654" };

/** The account's bookings with the main dentist, made once: when it has none yet. */
const bookOnce = async (session, person, doctorId, bookings) => {
  await session.must("PATCH", "/auth/users/me", { body: person });
  const mine = await session.must("GET", "/medical-histories/bookings/mine", { query: { limit: 50 } });
  if (mine.totalCount > 0) return false;
  for (const [actId, day, time, patientNote] of bookings) {
    await session.must("POST", "/medical-histories/bookings", {
      body: { doctorId, actId, startsAt: tunisInstant(openDay(day), time), patient: person, patientNote },
    });
  }
  return true;
};

// ------------------------------------------------------------------- main ---

const ACCOUNTS = {
  amira: { email: "demo.amira@example.test", username: "demo-amira" },
  hedi: { email: "demo.hedi@example.test", username: "demo-hedi" },
  sana: { email: "demo.sana@example.test", username: "demo-sana" },
  walid: { email: "demo.walid@example.test", username: "demo-walid" },
  nadia: { email: "demo.nadia@example.test", username: "demo-nadia" },
  omar: { email: "demo.omar@example.test", username: "demo-omar" },
  amel: { email: "demo.amel@example.test", username: "demo-amel" },
};

const accountsFile = (password, slug) => `# Demo accounts

Made by \`pnpm seed:demo\` on ${tunisDate(0)}, for this computer's development stack only.
This file is not committed. The dates of the demo appointments are relative to that day.

All demo accounts share one password:

Password: \`${password}\`

| Sign in as                | Who                                                       | Try                                                                                                             |
| ------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| ${ACCOUNTS.amira.email}   | Dr. Amira Ben Salah, Clinique Dentaire du Lac (Tunis)     | The dashboard with data: Home, patients, acts, online bookings (two wait for a patient record), calendar, set-up |
| ${ACCOUNTS.hedi.email}    | Dr. Hedi Mejri, Cabinet Dentaire Mejri (Sfax)             | A practice that just started: two acts, no patients yet (empty states)                                          |
| ${ACCOUNTS.nadia.email}   | Nadia Ferchichi, a patient                                | My appointments: two upcoming (cancel one), one she cancelled, one past visit; book again                       |
| ${ACCOUNTS.omar.email}    | Omar Zouari, a patient                                    | Two online bookings the practice has not linked to a record yet                                                 |
| ${ACCOUNTS.amel.email}    | A new patient whose address is not confirmed              | The "confirm your email" bar; the link is in the mail catcher, http://localhost:8025                             |
| ${ACCOUNTS.sana.email}    | A dentist whose application waits                         | Apply as a dentist: the waiting state                                                                           |
| ${ACCOUNTS.walid.email}   | A dentist whose application was rejected                  | Apply as a dentist: the rejection and its reason, apply again                                                   |

The administrator is your own root account (USER_EMAIL and USER_PASSWORD of the root \`.env\`):
All practices (suspend, reactivate) and Applications (approve or reject the one that waits).

- Patient site: https://localhost:3000 (find a dentist: Tunis or Sfax; Dr. Amira's page: /doctors/${slug})
- Dashboard: https://localhost:3000/dashboard
- Every email the app sends: http://localhost:8025
`;

const main = async () => {
  console.log("Demo data for the development stack");
  const adminEmail = process.env.USER_EMAIL;
  const adminPassword = process.env.USER_PASSWORD;
  if (!adminEmail || !adminPassword)
    throw new Error('USER_EMAIL or USER_PASSWORD is not set. Run "pnpm seed:demo" from the repo root: it loads the root .env.');
  const admin = await login(adminEmail, adminPassword);
  if (!admin) throw new Error("The root account (USER_EMAIL, USER_PASSWORD of the root .env) could not sign in.");

  const password = demoPassword();
  // Written before any account is made, so the password is never lost.
  writeFileSync(ACCOUNTS_FILE, accountsFile(password, "amira-ben-salah"));

  log("the main dentist and her practice");
  const amira = await ensureDentist(admin, ACCOUNTS.amira, password, {
    practiceName: "Clinique Dentaire du Lac",
    address: address("Tunis"),
    phoneNumber: "+216 71 234 567",
    licenceNumber: "TN-AMIR-4821",
  });
  const { acts, patients, slug } = await fillPractice(amira);

  log("patient accounts and their online bookings");
  const doctorId = amira.claims.userId;
  const nadia = await ensureAccount(ACCOUNTS.nadia, password);
  const nadiaBooked = await bookOnce(nadia, NADIA, doctorId, [
    [acts.checkup._id, 2, "09:00", "First visit, I have a sensitive tooth."],
    [acts.checkup._id, 3, "09:00", "Cannot make it, sorry."],
    [acts.filling._id, 4, "09:00", ""],
  ]);
  if (nadiaBooked) {
    // She cancels one of her own bookings.
    const mine = await nadia.must("GET", "/medical-histories/bookings/mine", { query: { limit: 50 } });
    const target = mine.items.find((item) => item.startsAt === tunisInstant(openDay(3), "09:00"));
    if (target) await nadia.must("POST", `/medical-histories/bookings/${target.id}/cancel`);
  }
  const omar = await ensureAccount(ACCOUNTS.omar, password);
  await bookOnce(omar, OMAR, doctorId, [
    [acts.checkup._id, 2, "10:00", "Please call me before."],
    [acts.checkup._id, 5, "09:00", "Second visit."],
  ]);
  // The dentist links Nadia's bookings to her record; Omar's wait.
  const online = await amira.must("GET", "/medical-histories/appointments/online", { query: { limit: 50 } });
  for (const item of online.items) {
    if (item.linked || item.patientSnapshot?.fullName !== NADIA.fullName) continue;
    await amira.must("POST", `/medical-histories/appointments/${item._id}/link`, {
      body: { medicalHistoryId: patients.nadia.medicalHistoryId },
    });
  }
  log("a patient whose address is not confirmed");
  await ensureAccount(ACCOUNTS.amel, password, { confirm: false });

  log("a second practice, a waiting and a rejected application");
  const hedi = await ensureDentist(admin, ACCOUNTS.hedi, password, {
    practiceName: "Cabinet Dentaire Mejri",
    address: address("Sfax", "45 Avenue Hedi Chaker", "3000"),
    phoneNumber: "+216 74 221 908",
    licenceNumber: "TN-HEDI-3307",
  });
  await fillSecondPractice(hedi);
  const sana = await ensureAccount(ACCOUNTS.sana, password);
  await ensureApplication(sana, {
    practiceName: "Cabinet Sourire de Carthage",
    address: address("Carthage", "8 Rue Hannibal", "2016"),
    phoneNumber: "+216 71 730 415",
    licenceNumber: "TN-SANA-5590",
  });
  const walid = await ensureAccount(ACCOUNTS.walid, password);
  const rejected = await ensureApplication(walid, {
    practiceName: "Smile Studio Sousse",
    address: address("Sousse", "21 Boulevard du 14 Janvier", "4000"),
    phoneNumber: "+216 73 225 664",
    licenceNumber: "TN-WALI-0000",
  });
  if (rejected.status === "PENDING")
    await admin.must("POST", `/practices/applications/${rejected._id}/reject`, {
      body: { reason: "The licence number could not be found in the dentists' register. Please check it and apply again." },
    });

  writeFileSync(ACCOUNTS_FILE, accountsFile(password, slug));
  console.log(`Done. The demo accounts and their password are in ${path.basename(ACCOUNTS_FILE)}.`);
};

main().catch((error) => {
  console.error(`\nStopped: ${error.message}`);
  process.exitCode = 1;
});
