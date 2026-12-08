import app from "app";
import mongoose, { connect } from "mongoose";
import { createServer } from "node:http";
import { start } from "start";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ArchiveIndexResult } from "helpers/archiveIndex";
import { migratePatientArchive } from "helpers/migratePatientArchive";
import {
  migratePatientsToPractices,
  type PatientPracticeMigrationResult,
} from "helpers/migratePractice";

vi.mock("mongoose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("mongoose")>()),
  connect: vi.fn(),
}));
vi.mock("helpers/migratePractice", () => ({
  migratePatientsToPractices: vi.fn(),
}));
vi.mock("helpers/migratePatientArchive", () => ({
  migratePatientArchive: vi.fn(),
}));
vi.mock("app", () => ({ default: { listen: vi.fn() } }));

const order: string[] = [];
vi.mocked(connect).mockImplementation(async () => {
  order.push("connect");
  return mongoose;
});

// What each migration answers: nothing was changed.
const patientsMigrated: PatientPracticeMigrationResult = {
  patientsPlaced: 0,
  identityIndex: { created: false, dropped: 0 },
};
const archiveMigrated: ArchiveIndexResult = { flagged: 0, created: false, dropped: 0 };
// A real server that never listens: what app.listen answers.
const idleServer = createServer();

afterEach(() => {
  order.length = 0;
  vi.mocked(migratePatientsToPractices).mockReset();
  vi.mocked(migratePatientArchive).mockReset();
  vi.mocked(app.listen).mockReset();
});

describe("start", () => {
  it("migrates the practices, then the archive flags, after connecting, and listens only then", async () => {
    vi.mocked(migratePatientsToPractices).mockImplementation(async () => {
      order.push("migrate");
      return patientsMigrated;
    });
    vi.mocked(migratePatientArchive).mockImplementation(async () => {
      order.push("archive");
      return archiveMigrated;
    });
    vi.mocked(app.listen).mockImplementation(() => {
      order.push("listen");
      return idleServer;
    });

    await start();

    expect(order).toEqual(["connect", "migrate", "archive", "listen"]);
  });

  it("never listens when the migration fails", async () => {
    vi.mocked(migratePatientsToPractices).mockRejectedValue(new Error("migration failed"));

    await expect(start()).rejects.toThrow("migration failed");

    expect(migratePatientArchive).not.toHaveBeenCalled();
    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the archive migration fails", async () => {
    vi.mocked(migratePatientArchive).mockRejectedValue(new Error("archive migration failed"));

    await expect(start()).rejects.toThrow("archive migration failed");

    expect(app.listen).not.toHaveBeenCalled();
  });
});
