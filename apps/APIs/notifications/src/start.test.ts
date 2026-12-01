import app from "app";
import Emails from "models/emails";
import { connect } from "mongoose";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmailWorker } from "worker";

vi.mock("mongoose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("mongoose")>()),
  connect: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));
vi.mock("models/emails", () => ({ default: { init: vi.fn() } }));
vi.mock("worker", () => ({ createEmailWorker: vi.fn() }));

const order: string[] = [];
const worker = {
  start: vi.fn(() => order.push("worker")),
  stop: vi.fn(async () => undefined),
};
vi.mocked(connect).mockImplementation((async () => {
  order.push("connect");
}) as never);
vi.mocked(Emails.init).mockImplementation((async () => {
  order.push("indexes");
}) as never);
vi.mocked(createEmailWorker).mockImplementation(() => worker as never);

afterEach(() => {
  order.length = 0;
  vi.mocked(app.listen).mockReset();
  vi.mocked(connect).mockClear();
  worker.start.mockClear();
  vi.unstubAllEnvs();
});

describe("start", () => {
  it("connects, builds the outbox's indexes and starts the worker before it listens", async () => {
    vi.mocked(app.listen).mockImplementation((() => {
      order.push("listen");
      return { close: (done: () => void) => done() };
    }) as never);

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
