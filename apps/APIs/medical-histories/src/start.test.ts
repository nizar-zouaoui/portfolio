import app from "app";
import { connect } from "mongoose";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";

import { migrateActBookingFields } from "helpers/migrateActBooking";
import { migrateAppointments } from "helpers/migrateAppointments";
import { migrateBookingIndex } from "helpers/migrateBookingIndex";
import { migrateLinkIndex } from "helpers/migrateLinkIndex";
import { migrateClinicalDataToPractices } from "helpers/migratePractice";

vi.mock("mongoose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("mongoose")>()),
  connect: vi.fn(),
}));
vi.mock("helpers/migrateAppointments", () => ({
  migrateAppointments: vi.fn(),
}));
vi.mock("helpers/migratePractice", () => ({
  migrateClinicalDataToPractices: vi.fn(),
}));
vi.mock("helpers/migrateActBooking", () => ({
  migrateActBookingFields: vi.fn(),
}));
vi.mock("helpers/migrateBookingIndex", () => ({
  migrateBookingIndex: vi.fn(),
}));
vi.mock("helpers/migrateLinkIndex", () => ({
  migrateLinkIndex: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));

const order: string[] = [];
vi.mocked(connect).mockImplementation((async () => {
  order.push("connect");
}) as never);

afterEach(() => {
  order.length = 0;
  vi.mocked(migrateAppointments).mockReset();
  vi.mocked(migrateClinicalDataToPractices).mockReset();
  vi.mocked(migrateActBookingFields).mockReset();
  vi.mocked(migrateBookingIndex).mockReset();
  vi.mocked(migrateLinkIndex).mockReset();
  vi.mocked(app.listen).mockReset();
});

describe("start", () => {
  it("migrates the appointments, then the practices, then the acts, then the booking index, then the link index, after connecting, and listens only then", async () => {
    vi.mocked(migrateAppointments).mockImplementation(async () => {
      order.push("migrate appointments");
      return {} as never;
    });
    vi.mocked(migrateClinicalDataToPractices).mockImplementation(async () => {
      order.push("migrate practices");
      return {} as never;
    });
    vi.mocked(migrateActBookingFields).mockImplementation(async () => {
      order.push("migrate acts");
      return {} as never;
    });
    vi.mocked(migrateBookingIndex).mockImplementation(async () => {
      order.push("booking index");
      return {} as never;
    });
    vi.mocked(migrateLinkIndex).mockImplementation(async () => {
      order.push("link index");
      return {} as never;
    });
    vi.mocked(app.listen).mockImplementation((() => {
      order.push("listen");
    }) as never);

    await start();

    expect(order).toEqual([
      "connect",
      "migrate appointments",
      "migrate practices",
      "migrate acts",
      "booking index",
      "link index",
      "listen",
    ]);
  });

  it("never listens when the appointment migration fails", async () => {
    vi.mocked(migrateAppointments).mockRejectedValue(new Error("migration failed"));

    await expect(start()).rejects.toThrow("migration failed");

    expect(migrateClinicalDataToPractices).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the practice migration fails", async () => {
    vi.mocked(migrateClinicalDataToPractices).mockRejectedValue(
      new Error("practice migration failed")
    );

    await expect(start()).rejects.toThrow("practice migration failed");

    expect(migrateActBookingFields).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the act migration fails", async () => {
    vi.mocked(migrateActBookingFields).mockRejectedValue(new Error("act migration failed"));

    await expect(start()).rejects.toThrow("act migration failed");

    expect(migrateBookingIndex).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the booking index migration fails", async () => {
    vi.mocked(migrateBookingIndex).mockRejectedValue(new Error("index migration failed"));

    await expect(start()).rejects.toThrow("index migration failed");

    expect(migrateLinkIndex).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the link index migration fails", async () => {
    vi.mocked(migrateLinkIndex).mockRejectedValue(new Error("link index migration failed"));

    await expect(start()).rejects.toThrow("link index migration failed");

    expect(app.listen).not.toHaveBeenCalled();
  });
});
