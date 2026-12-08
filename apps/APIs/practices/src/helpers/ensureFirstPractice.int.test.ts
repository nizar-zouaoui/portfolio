import {
  FIRST_PRACTICE_ID,
  FIRST_PRACTICE_NAME,
} from "@nizar-repo/shared-types/practices";
import Practices from "models/practices";
import { createPractice, useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ensureFirstPractice } from "./ensureFirstPractice";
import logger from "./logger";

useTestDatabase();

// Every test starts from an empty collection (this file only).
beforeEach(async () => {
  await Practices.deleteMany({});
});

describe("ensureFirstPractice", () => {
  it("creates the first practice in an empty collection", async () => {
    const result = await ensureFirstPractice();

    expect(result).toBe("created");
    const practices = await Practices.find().lean();
    expect(practices).toHaveLength(1);
    expect(practices[0]).toMatchObject({
      name: FIRST_PRACTICE_NAME,
      slug: "first-practice",
      status: "ACTIVE",
    });
    expect(practices[0]._id.toString()).toBe(FIRST_PRACTICE_ID);
  });

  it("does nothing on a second run", async () => {
    await ensureFirstPractice();
    const before = await Practices.find().lean();

    const result = await ensureFirstPractice();

    expect(result).toBe("not-needed");
    expect(await Practices.find().lean()).toEqual(before);
  });

  it("keeps a renamed first practice as it is", async () => {
    await ensureFirstPractice();
    await Practices.updateOne({ _id: FIRST_PRACTICE_ID }, { name: "Renamed" });

    await ensureFirstPractice();

    expect((await Practices.findById(FIRST_PRACTICE_ID).lean())!.name).toBe("Renamed");
  });

  it("creates nothing when another practice already exists", async () => {
    const other = await createPractice();

    const result = await ensureFirstPractice();

    expect(result).toBe("not-needed");
    const practices = await Practices.find().lean();
    expect(practices.map(({ _id }) => _id.toString())).toEqual([other._id.toString()]);
  });

  it("is safe when two instances start together", async () => {
    const results = await Promise.all([ensureFirstPractice(), ensureFirstPractice()]);

    expect(results.filter((result) => result === "created")).toHaveLength(1);
    expect(await Practices.countDocuments()).toBe(1);
    expect(await Practices.exists({ _id: FIRST_PRACTICE_ID })).toBeTruthy();
  });

  it("treats a duplicate first-practice id from another instance as done", async () => {
    // The other instance inserts between this one's emptiness check and insert.
    const original = Practices.exists.bind(Practices);
    const exists = vi.spyOn(Practices, "exists");
    exists.mockImplementationOnce((filter) =>
      Object.assign(original(filter), {
        // The query's own result is replaced: the emptiness check sees no practice.
        exec: async () => {
          await Practices.create({
            _id: FIRST_PRACTICE_ID,
            name: FIRST_PRACTICE_NAME,
            slug: "first-practice",
          });
          return null;
        },
      })
    );
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const result = await ensureFirstPractice();

    exists.mockRestore();
    info.mockRestore();
    expect(result).toBe("exists");
    expect(await Practices.countDocuments()).toBe(1);
  });

  it("rethrows any other database error", async () => {
    const create = vi
      .spyOn(Practices, "create")
      .mockRejectedValueOnce(new Error("disk full"));

    await expect(ensureFirstPractice()).rejects.toThrow("disk full");

    create.mockRestore();
    expect(await Practices.countDocuments()).toBe(0);
  });
});
