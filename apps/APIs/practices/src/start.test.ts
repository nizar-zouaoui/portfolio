import app from "app";
import DoctorApplications from "models/doctorApplications";
import { connect } from "mongoose";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ensureFirstPractice } from "helpers/ensureFirstPractice";

vi.mock("mongoose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("mongoose")>()),
  connect: vi.fn(),
}));
vi.mock("helpers/ensureFirstPractice", () => ({
  ensureFirstPractice: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));
vi.mock("models/doctorApplications", () => ({ default: { init: vi.fn() } }));

const order: string[] = [];
vi.mocked(connect).mockImplementation((async () => {
  order.push("connect");
}) as never);

afterEach(() => {
  order.length = 0;
  vi.mocked(ensureFirstPractice).mockReset();
  vi.mocked(app.listen).mockReset();
});

describe("start", () => {
  it("creates the first practice after connecting and listens only then", async () => {
    vi.mocked(ensureFirstPractice).mockImplementation(async () => {
      order.push("first practice");
      return "created";
    });
    vi.mocked(DoctorApplications.init).mockImplementation((async () => {
      order.push("application indexes");
    }) as never);
    vi.mocked(app.listen).mockImplementation((() => {
      order.push("listen");
    }) as never);

    await start();

    expect(order).toEqual(["connect", "first practice", "application indexes", "listen"]);
  });

  it("never listens when the first practice cannot be made", async () => {
    vi.mocked(ensureFirstPractice).mockRejectedValue(new Error("no database"));

    await expect(start()).rejects.toThrow("no database");

    expect(app.listen).not.toHaveBeenCalled();
  });
});
