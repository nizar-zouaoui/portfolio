import app from "app";
import Emails from "models/emails";
import mongoose, { connect } from "mongoose";
import { createServer } from "node:http";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmailWorker, type EmailWorker } from "worker";

vi.mock("mongoose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("mongoose")>()),
  connect: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));
vi.mock("models/emails", () => ({ default: { init: vi.fn() } }));
vi.mock("worker", () => ({ createEmailWorker: vi.fn() }));

// Model.init() answers a document in the types (the model at run time): the
// mocked one answers a real, empty document of the same model.
const emptyEmail = async () => {
  const { default: RealEmails } = await vi.importActual<typeof import("models/emails")>("models/emails");
  return new RealEmails();
};

const order: string[] = [];
const worker = {
  id: "test",
  start: vi.fn<EmailWorker["start"]>(() => {
    order.push("worker");
  }),
  kick: vi.fn<EmailWorker["kick"]>(),
  stop: vi.fn<EmailWorker["stop"]>(async () => undefined),
  runOnce: vi.fn<EmailWorker["runOnce"]>(async () => 0),
} satisfies EmailWorker;
vi.mocked(connect).mockImplementation(async () => {
  order.push("connect");
  return mongoose;
});
vi.mocked(Emails.init).mockImplementation(async () => {
  order.push("indexes");
  return emptyEmail();
});
vi.mocked(createEmailWorker).mockImplementation(() => worker);

afterEach(() => {
  order.length = 0;
  vi.mocked(app.listen).mockReset();
  vi.mocked(connect).mockClear();
  worker.start.mockClear();
  vi.unstubAllEnvs();
});

describe("start", () => {
  it("connects, builds the outbox's indexes and starts the worker before it listens", async () => {
    const server = createServer();
    vi.spyOn(server, "close").mockImplementation((done) => {
      done?.();
      return server;
    });
    vi.mocked(app.listen).mockImplementation(() => {
      order.push("listen");
      return server;
    });

    const service = await start();

    expect(order).toEqual(["connect", "indexes", "worker", "listen"]);
    await service.stop();
    expect(worker.stop).toHaveBeenCalled();
  });

  it("never connects or listens in production with incomplete mail settings", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMTP_HOST", "smtp.example.test");

    await expect(start()).rejects.toThrow("SMTP_FROM is not set");

    expect(connect).not.toHaveBeenCalled();
    expect(worker.start).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the indexes cannot be built", async () => {
    vi.mocked(Emails.init).mockRejectedValueOnce(new Error("duplicate keys"));

    await expect(start()).rejects.toThrow("duplicate keys");

    expect(worker.start).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });
});
