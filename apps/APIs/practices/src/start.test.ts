import app from "app";
import DoctorApplications from "models/doctorApplications";
import DoctorProfiles from "models/doctorProfiles";
import mongoose, { connect } from "mongoose";
import { createServer } from "node:http";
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
vi.mock("models/doctorProfiles", () => ({ default: { init: vi.fn() } }));

const order: string[] = [];
vi.mocked(connect).mockImplementation(async () => {
  order.push("connect");
  return mongoose;
});
// Model.init() answers a document in the types (the model at run time): the
// mocked ones answer a real, empty document of the same model.
const emptyApplication = async () => {
  const { default: Real } =
    await vi.importActual<typeof import("models/doctorApplications")>("models/doctorApplications");
  return new Real();
};
const emptyProfile = async () => {
  const { default: Real } =
    await vi.importActual<typeof import("models/doctorProfiles")>("models/doctorProfiles");
  return new Real();
};
// A real server that never listens: what app.listen answers.
const idleServer = createServer();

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
    vi.mocked(DoctorApplications.init).mockImplementation(async () => {
      order.push("application indexes");
      return emptyApplication();
    });
    vi.mocked(DoctorProfiles.init).mockImplementation(async () => {
      order.push("profile indexes");
      return emptyProfile();
    });
    vi.mocked(app.listen).mockImplementation(() => {
      order.push("listen");
      return idleServer;
    });

    await start();

    expect(order).toEqual([
      "connect",
      "first practice",
      "application indexes",
      "profile indexes",
      "listen",
    ]);
  });

  it("never listens when the profile indexes cannot be built", async () => {
    vi.mocked(DoctorProfiles.init).mockRejectedValueOnce(new Error("duplicate slugs"));

    await expect(start()).rejects.toThrow("duplicate slugs");

    expect(app.listen).not.toHaveBeenCalled();
  });

  it("never listens when the first practice cannot be made", async () => {
    vi.mocked(ensureFirstPractice).mockRejectedValue(new Error("no database"));

    await expect(start()).rejects.toThrow("no database");

    expect(app.listen).not.toHaveBeenCalled();
  });
});
