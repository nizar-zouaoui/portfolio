import app from "app";
import { createBookingEmailsJob } from "jobs/bookingEmails";
import { setActiveBookingEmailsJob } from "jobs/bookingEmails/active";
import mongoose, { connect } from "mongoose";
import { createServer } from "node:http";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ArchiveIndexResult } from "helpers/archiveIndex";
import { migrateActArchive } from "helpers/migrateActArchive";
import {
  type ActBookingMigrationResult,
  migrateActBookingFields,
} from "helpers/migrateActBooking";
import {
  type ActSnapshotMigrationResult,
  migrateActSnapshots,
} from "helpers/migrateActSnapshots";
import {
  type AppointmentMigrationResult,
  migrateAppointments,
} from "helpers/migrateAppointments";
import {
  type BookingIndexMigrationResult,
  migrateBookingIndex,
} from "helpers/migrateBookingIndex";
import {
  type LinkIndexMigrationResult,
  migrateLinkIndex,
} from "helpers/migrateLinkIndex";
import {
  type ClinicalPracticeMigrationResult,
  migrateClinicalDataToPractices,
} from "helpers/migratePractice";
import {
  migrateSlotLength,
  type SlotLengthMigrationResult,
} from "helpers/migrateSlotLength";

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
vi.mock("helpers/migrateActArchive", () => ({
  migrateActArchive: vi.fn(),
}));
vi.mock("helpers/migrateActSnapshots", () => ({
  migrateActSnapshots: vi.fn(),
}));
vi.mock("helpers/migrateSlotLength", () => ({
  migrateSlotLength: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));
const job = vi.hoisted(() => ({
  id: "test",
  start: vi.fn(),
  stop: vi.fn(async () => undefined),
  kick: vi.fn(),
  runOnce: vi.fn(),
}));
vi.mock("jobs/bookingEmails", () => ({ createBookingEmailsJob: vi.fn(() => job) }));
vi.mock("jobs/bookingEmails/active", () => ({
  setActiveBookingEmailsJob: vi.fn(),
  kickBookingEmails: vi.fn(),
}));

const order: string[] = [];
vi.mocked(connect).mockImplementation(async () => {
  order.push("connect");
  return mongoose;
});

// What each migration answers: nothing was changed.
const appointmentsMigrated: AppointmentMigrationResult = {
  historiesUnlisted: 0,
  linked: 0,
  listedTwice: 0,
  listedMissing: 0,
  datesConverted: 0,
  statusesSet: 0,
  sourcesSet: 0,
  orphans: 0,
};
const noIndexReplaced = { created: false, dropped: 0 };
const practicesMigrated: ClinicalPracticeMigrationResult = {
  actsPlaced: 0,
  appointmentsPlaced: 0,
  medicalHistoriesPlaced: 0,
  actNameIndex: noIndexReplaced,
  appointmentHistoryIndex: noIndexReplaced,
};
const actBookingMigrated: ActBookingMigrationResult = { durationsSet: 0, bookableFlagsSet: 0 };
const bookingIndexMigrated: BookingIndexMigrationResult = noIndexReplaced;
const linkIndexMigrated: LinkIndexMigrationResult = noIndexReplaced;
const actArchiveMigrated: ArchiveIndexResult = { flagged: 0, created: false, dropped: 0 };
const actSnapshotsMigrated: ActSnapshotMigrationResult = {
  appointmentsUpdated: 0,
  entriesFilled: 0,
  entriesWithoutAct: 0,
};
const slotLengthMigrated: SlotLengthMigrationResult = {
  settingsCleared: 0,
  bookingsReunited: 0,
  bookingsLeft: 0,
};
// A real server that never listens: what app.listen answers.
const idleServer = createServer();

afterEach(() => {
  order.length = 0;
  vi.mocked(migrateAppointments).mockReset();
  vi.mocked(migrateClinicalDataToPractices).mockReset();
  vi.mocked(migrateActBookingFields).mockReset();
  vi.mocked(migrateBookingIndex).mockReset();
  vi.mocked(migrateLinkIndex).mockReset();
  vi.mocked(migrateActArchive).mockReset();
  vi.mocked(migrateActSnapshots).mockReset();
  vi.mocked(migrateSlotLength).mockReset();
  vi.mocked(app.listen).mockReset();
  vi.mocked(createBookingEmailsJob).mockClear();
  vi.mocked(setActiveBookingEmailsJob).mockClear();
  job.start.mockReset();
  job.stop.mockClear();
  delete process.env.REMINDER_HOURS_BEFORE;
});

describe("start", () => {
  it("migrates the appointments, then the practices, then the acts, then the booking index, then the link index, then the act archive flags, then the act snapshots, then the slot length, after connecting, and listens only then", async () => {
    vi.mocked(migrateAppointments).mockImplementation(async () => {
      order.push("migrate appointments");
      return appointmentsMigrated;
    });
    vi.mocked(migrateClinicalDataToPractices).mockImplementation(async () => {
      order.push("migrate practices");
      return practicesMigrated;
    });
    vi.mocked(migrateActBookingFields).mockImplementation(async () => {
      order.push("migrate acts");
      return actBookingMigrated;
    });
    vi.mocked(migrateBookingIndex).mockImplementation(async () => {
      order.push("booking index");
      return bookingIndexMigrated;
    });
    vi.mocked(migrateLinkIndex).mockImplementation(async () => {
      order.push("link index");
      return linkIndexMigrated;
    });
    vi.mocked(migrateActArchive).mockImplementation(async () => {
      order.push("act archive");
      return actArchiveMigrated;
    });
    vi.mocked(migrateActSnapshots).mockImplementation(async () => {
      order.push("act snapshots");
      return actSnapshotsMigrated;
    });
    vi.mocked(migrateSlotLength).mockImplementation(async () => {
      order.push("slot length");
      return slotLengthMigrated;
    });
    vi.mocked(app.listen).mockImplementation(() => {
      order.push("listen");
      return idleServer;
    });
    job.start.mockImplementation(() => {
      order.push("booking emails job");
    });

    await start();

    expect(order).toEqual([
      "connect",
      "migrate appointments",
      "migrate practices",
      "migrate acts",
      "booking index",
      "link index",
      "act archive",
      "act snapshots",
      "slot length",
      "booking emails job",
      "listen",
    ]);
    expect(setActiveBookingEmailsJob).toHaveBeenCalledWith(job);
  });

  it("gives the job the settings and the medical-histories service's queue", async () => {
    process.env.REMINDER_HOURS_BEFORE = "24";
    await start();
    expect(createBookingEmailsJob).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ reminderHoursBefore: 24, pollIntervalMs: 60_000 }),
        queue: expect.any(Function),
      })
    );
  });

  it("stops the job, then the listener, when asked", async () => {
    const server = createServer();
    const close = vi.spyOn(server, "close").mockImplementation((done) => {
      done?.();
      return server;
    });
    vi.mocked(app.listen).mockReturnValue(server);
    const running = await start();

    await running.stop();

    expect(setActiveBookingEmailsJob).toHaveBeenLastCalledWith(undefined);
    expect(job.stop).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it("never starts the job when a migration fails", async () => {
    vi.mocked(migrateActSnapshots).mockRejectedValue(new Error("act snapshot migration failed"));
    await expect(start()).rejects.toThrow();
    expect(job.start).not.toHaveBeenCalled();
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

    expect(migrateActArchive).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the act archive migration fails", async () => {
    vi.mocked(migrateActArchive).mockRejectedValue(new Error("act archive migration failed"));

    await expect(start()).rejects.toThrow("act archive migration failed");

    expect(migrateActSnapshots).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the act snapshot migration fails", async () => {
    vi.mocked(migrateActSnapshots).mockRejectedValue(new Error("act snapshot migration failed"));

    await expect(start()).rejects.toThrow("act snapshot migration failed");

    expect(app.listen).not.toHaveBeenCalled();
  });
});
