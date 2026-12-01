/**
 * The emails a doctor application's decision sends (email step 5, C56): one
 * approval email once the role is granted, one refusal email, none for a
 * repeat or a race lost, never the reason an administrator typed, and the
 * decision never fails or waits because of the notifications API (the SDK's
 * queueEmail is a recorder, test/setup).
 */
import { godRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";
import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import { bearer, fakeObjectId, tokenForRole } from "@nizar-repo/route-protection/testing";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import DoctorApplications from "models/doctorApplications";
import { app, BASE, request, unique, useTestDatabase } from "test/helpers";
import { httpStub } from "test/httpJsonStub";
import { beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";

vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

useTestDatabase();
beforeEach(() => httpStub.reset());

const APPLICATIONS = `${BASE}/applications`;
const { APPROVED } = DOCTOR_APPLICATION_STATUS;

const applicant = () => {
  const userId = fakeObjectId();
  const email = `dentist-${unique()}@example.test`;
  return { userId, email, auth: bearer(tokenForRole(userRole, { userId, email, emailConfirmed: true })) };
};

const admin = () =>
  bearer(tokenForRole(godRole, { userId: fakeObjectId(), practiceId: FIRST_PRACTICE_ID }));

const validBody = (practiceName = `Smile ${unique()}`) => ({
  practiceName,
  address: { street: "1 Rue de Rome", postalCode: "1000", city: "Tunis", country: "Tunisia" },
  phoneNumber: "+216 71 000 000",
  licenceNumber: "TN-12345",
});

const pendingApplication = async (practiceName?: string) => {
  const who = applicant();
  const response = await request(app).post(APPLICATIONS).set("Authorization", who.auth).send(validBody(practiceName));
  expect(response.status).toBe(201);
  return { who, id: response.body._id as string };
};

const approve = (id: string) => request(app).post(`${APPLICATIONS}/${id}/approve`).set("Authorization", admin());
const reject = (id: string, reason = "Licence not found") =>
  request(app).post(`${APPLICATIONS}/${id}/reject`).set("Authorization", admin()).send({ reason });
const stored = async (id: string) => (await DoctorApplications.findById(id).lean())!;

/** What the practices API asked the notifications API for so far, as [service, body]. */
const queued = () => vi.mocked(queueEmail).mock.calls;
/** The queueing runs in the background: wait until it was asked for. */
const queuedBy = async (count: number) => {
  await vi.waitFor(() => expect(queued()).toHaveLength(count));
  return queued();
};
/** Lets the background work of a repeated call finish before checking that nothing more was queued. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("approval", () => {
  it("queues one email for the applicant's account once the role is granted, with no data", async () => {
    const { who, id } = await pendingApplication();

    expect((await approve(id)).status).toBe(200);

    expect(await queuedBy(1)).toEqual([
      [
        "practices",
        {
          template: "doctor-application-approved",
          to: { userId: who.userId },
          data: {},
          idempotencyKey: `doctor-application:${id}:approved`,
        },
      ],
    ]);
  });

  it("queues nothing while the role is not granted, and one email when the retry completes the approval", async () => {
    const { id } = await pendingApplication();
    httpStub.failWith = new Error("down");

    expect((await approve(id)).status).toBe(502);
    await settle();
    expect(queued()).toHaveLength(0);

    httpStub.failWith = undefined;
    expect((await approve(id)).status).toBe(200);
    expect(await queuedBy(1)).toHaveLength(1);
  });

  it("queues nothing for an approval that was already complete", async () => {
    const { id } = await pendingApplication();
    await approve(id);
    await queuedBy(1);

    await approve(id);
    await approve(id);
    await settle();

    expect(queued()).toHaveLength(1);
  });

  it("queues exactly one email for concurrent approvals", async () => {
    const { id } = await pendingApplication();

    await Promise.all([approve(id), approve(id), approve(id)]);
    await settle();

    expect(queued()).toHaveLength(1);
    expect(queued()[0][1].idempotencyKey).toBe(`doctor-application:${id}:approved`);
  });
});

describe("refusal", () => {
  it("queues one email with no data, and never the reason an administrator typed", async () => {
    const { who, id } = await pendingApplication();

    expect((await reject(id, "Licence TN-12345 looks forged")).status).toBe(200);

    const calls = await queuedBy(1);
    expect(calls[0]).toEqual([
      "practices",
      {
        template: "doctor-application-refused",
        to: { userId: who.userId },
        data: {},
        idempotencyKey: `doctor-application:${id}:rejected`,
      },
    ]);
    expect(JSON.stringify(calls)).not.toContain("forged");
  });

  it("queues nothing for a repeat, for a refusal after an approval, or for an unknown application", async () => {
    const refused = await pendingApplication();
    await reject(refused.id);
    await queuedBy(1);
    const approved = await pendingApplication();
    await approve(approved.id);
    await queuedBy(2);

    expect((await reject(refused.id)).status).toBe(409);
    expect((await approve(refused.id)).status).toBe(409);
    expect((await reject(approved.id)).status).toBe(409);
    expect((await reject(fakeObjectId())).status).toBe(404);
    await settle();

    expect(queued()).toHaveLength(2);
  });

  it("queues one email in total for a concurrent approval and refusal, for the decision that won", async () => {
    const { id } = await pendingApplication();

    await Promise.all([approve(id), reject(id)]);
    await settle();

    const saved = await stored(id);
    expect(queued()).toHaveLength(1);
    expect(queued()[0][1].template).toBe(
      saved.status === APPROVED ? "doctor-application-approved" : "doctor-application-refused"
    );
  });
});

describe("a notifications API that is down", () => {
  it("does not fail the decision when it refuses or cannot be reached, and logs no address", async () => {
    const errors = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const first = await pendingApplication();
    const second = await pendingApplication();
    vi.mocked(queueEmail).mockRejectedValueOnce(new QueueEmailError(503, "Request failed with status code 503"));
    vi.mocked(queueEmail).mockRejectedValueOnce(new QueueEmailError(undefined, "connect ECONNREFUSED"));

    expect((await approve(first.id)).status).toBe(200);
    expect((await reject(second.id)).status).toBe(200);
    await vi.waitFor(() => expect(errors).toHaveBeenCalledTimes(2));

    const logged = errors.mock.calls.map((call) => String(call[0]));
    expect(logged[0]).toContain("doctor-application-approved");
    expect(logged[0]).toContain("(503)");
    expect(logged[1]).toContain("doctor-application-refused");
    expect(logged[1]).toContain("(no answer)");
    for (const line of logged) expect(line).not.toContain(first.who.email);
    expect((await stored(first.id)).status).toBe(APPROVED);
    errors.mockRestore();
  });

  it("does not wait for one that never answers", async () => {
    const { id } = await pendingApplication();
    vi.mocked(queueEmail).mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();

    const response = await approve(id);

    expect(response.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect((await stored(id)).roleGranted).toBe(true);
  });
});

describe("two practices side by side", () => {
  it("sends each applicant's email to that applicant only, with nothing of the other application", async () => {
    const first = await pendingApplication("Smile Tunis");
    const second = await pendingApplication("Smile Berlin");

    await approve(first.id);
    await reject(second.id, "No licence");

    const calls = await queuedBy(2);
    const byUser = new Map(calls.map(([, body]) => [body.to.userId, body]));
    expect(byUser.get(first.who.userId)).toMatchObject({
      template: "doctor-application-approved",
      idempotencyKey: `doctor-application:${first.id}:approved`,
      data: {},
    });
    expect(byUser.get(second.who.userId)).toMatchObject({
      template: "doctor-application-refused",
      idempotencyKey: `doctor-application:${second.id}:rejected`,
      data: {},
    });
    expect(JSON.stringify(calls)).not.toMatch(/Smile|No licence/);
  });
});
