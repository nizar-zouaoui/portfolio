import app from "app";
import { connect } from "mongoose";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";

import { migratePatientsToPractices } from "helpers/migratePractice";

vi.mock("mongoose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("mongoose")>()),
  connect: vi.fn(),
}));
vi.mock("helpers/migratePractice", () => ({
  migratePatientsToPractices: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));

const order: string[] = [];
vi.mocked(connect).mockImplementation((async () => {
  order.push("connect");
}) as never);

afterEach(() => {
  order.length = 0;
  vi.mocked(migratePatientsToPractices).mockReset();
  vi.mocked(app.listen).mockReset();
});

describe("start", () => {
  it("migrates after connecting and listens only then", async () => {
    vi.mocked(migratePatientsToPractices).mockImplementation(async () => {
      order.push("migrate");
      return {} as never;
    });
    vi.mocked(app.listen).mockImplementation((() => {
      order.push("listen");
    }) as never);

    await start();

    expect(order).toEqual(["connect", "migrate", "listen"]);
  });

  it("never listens when the migration fails", async () => {
    vi.mocked(migratePatientsToPractices).mockRejectedValue(new Error("migration failed"));

    await expect(start()).rejects.toThrow("migration failed");

    expect(app.listen).not.toHaveBeenCalled();
  });
});
