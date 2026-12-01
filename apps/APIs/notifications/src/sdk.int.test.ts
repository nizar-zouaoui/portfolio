/**
 * @nizar-repo/notifications-sdk's queueEmail against the real API (listening
 * on a free local port) and the test database: what another service gets
 * when it queues an email.
 */
import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";
import Emails from "models/emails";
import type { Server } from "node:http";
import { app, fakeObjectId, unique, useTestDatabase, useTestTemplate } from "test/helpers";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const target = vi.hoisted(() => ({ baseUrl: "" }));
vi.mock("@nizar-repo/notifications-sdk/baseUrl", () => ({ notificationsApiBaseUrl: () => target.baseUrl }));

useTestDatabase();
const template = useTestTemplate();

let server: Server;
beforeAll(
  () =>
    new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const { port } = server.address() as { port: number };
        target.baseUrl = `http://127.0.0.1:${port}/api/v1/notifications`;
        resolve();
      });
    })
);
afterAll(
  () =>
    new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    })
);

const email = () => ({
  template: template.name,
  to: { userId: fakeObjectId() },
  data: { name: "Amira", code: "123456" },
  idempotencyKey: `client:${unique()}`,
});

describe("queueEmail against the API", () => {
  it("queues the email as the calling service", async () => {
    const body = email();

    const queued = await queueEmail("medical-histories", body);

    expect(queued).toMatchObject({ template: template.name, status: "queued", idempotencyKey: body.idempotencyKey });
    const stored = await Emails.findById(queued.id).lean();
    expect(stored).toMatchObject({ requestedBy: "medical-histories", userId: body.to.userId, data: body.data });
  });

  it("answers a repeat with the same email", async () => {
    const body = email();

    const first = await queueEmail("practices", body);
    const second = await queueEmail("practices", body);

    expect(second.id).toBe(first.id);
    expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(1);
  });

  it("rejects with 422 when the data does not fit the template", async () => {
    const error = await queueEmail("auth", { ...email(), data: { name: "Amira", code: "12" } }).catch(
      (caught) => caught
    );

    expect(error).toBeInstanceOf(QueueEmailError);
    expect(error.status).toBe(422);
  });
});
