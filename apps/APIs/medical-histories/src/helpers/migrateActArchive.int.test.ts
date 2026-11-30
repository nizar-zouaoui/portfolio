import Acts, { ACT_NAME_INDEX, ACT_NAME_INDEX_OPTIONS } from "models/acts";
import { Types } from "mongoose";
import { PRACTICE_A, unique, useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migrateActArchive } from "helpers/migrateActArchive";

useTestDatabase();

const info = vi.spyOn(logger, "info");

/** An act as the previous version stored it: no archive flag. */
const legacyAct = async (name = `Legacy ${unique()}`) => {
  const _id = new Types.ObjectId();
  await Acts.collection.insertOne({ _id, name, price: 50, description: "Old", practiceId: PRACTICE_A });
  return _id;
};

const nameIndexes = async () =>
  (await Acts.collection.indexes())
    .filter((index) => JSON.stringify(index.key) === JSON.stringify(ACT_NAME_INDEX))
    .map((index) => ({
      name: index.name,
      unique: index.unique ?? false,
      partialFilterExpression: index.partialFilterExpression,
    }));

/** The collection as build step 6a left it: a unique index without a filter. */
beforeEach(async () => {
  await Acts.collection.deleteMany({});
  await Acts.collection.dropIndexes();
  await Acts.collection.createIndex({ ...ACT_NAME_INDEX }, { unique: true });
  info.mockClear();
});

describe("migrateActArchive", () => {
  it("gives every act without the flag archived: false, touching nothing else", async () => {
    const legacy = [await legacyAct(), await legacyAct()];
    const archivedId = new Types.ObjectId();
    await Acts.collection.insertOne({
      _id: archivedId,
      name: `Gone ${unique()}`,
      price: 1,
      practiceId: PRACTICE_A,
      archived: true,
    });
    const before = await Acts.collection.find({ _id: { $in: legacy } }).sort({ _id: 1 }).toArray();

    const result = await migrateActArchive();

    expect(result.flagged).toBe(2);
    const after = await Acts.collection.find({ _id: { $in: legacy } }).sort({ _id: 1 }).toArray();
    expect(after).toEqual(before.map((act) => ({ ...act, archived: false })));
    expect(await Acts.collection.findOne({ _id: archivedId })).toMatchObject({ archived: true });
  });

  it("replaces the unique index by the partial one, creating it before dropping the old one", async () => {
    await legacyAct();
    const createIndex = vi.spyOn(Acts.collection, "createIndex");
    const dropIndex = vi.spyOn(Acts.collection, "dropIndex");

    const result = await migrateActArchive();

    expect(result).toMatchObject({ created: true, dropped: 1 });
    expect(await nameIndexes()).toEqual([
      { name: ACT_NAME_INDEX_OPTIONS.name, unique: true, partialFilterExpression: { archived: false } },
    ]);
    expect(createIndex.mock.invocationCallOrder[0]).toBeLessThan(dropIndex.mock.invocationCallOrder[0]);
    createIndex.mockRestore();
    dropIndex.mockRestore();
  });

  it("a second run changes nothing, deletes nothing, and says so", async () => {
    await legacyAct();
    await legacyAct();
    await migrateActArchive();
    const documents = await Acts.collection.find().sort({ _id: 1 }).toArray();
    const indexes = await Acts.collection.indexes();
    info.mockClear();

    const second = await migrateActArchive();

    expect(second).toEqual({ flagged: 0, created: false, dropped: 0 });
    expect(await Acts.collection.find().sort({ _id: 1 }).toArray()).toEqual(documents);
    expect(await Acts.collection.indexes()).toEqual(indexes);
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toBe(
      "Act archive migration: 0 acts given archived: false; unique index on practiceId, name for active acts already present, 0 older act name index dropped"
    );
  });

  it("logs one summary line on the first run", async () => {
    await legacyAct();

    await migrateActArchive();

    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toBe(
      "Act archive migration: 1 acts given archived: false; unique index on practiceId, name for active acts created, 1 older act name index dropped"
    );
  });

  it("afterwards, an archived act's name can be used again, but two active acts still cannot share one", async () => {
    const name = `Scaling ${unique()}`;
    const old = await legacyAct(name);
    await migrateActArchive();
    await Acts.collection.updateOne({ _id: old }, { $set: { archived: true } });

    await Acts.collection.insertOne({ name, price: 1, practiceId: PRACTICE_A, archived: false });

    await expect(
      Acts.collection.insertOne({ name, price: 2, practiceId: PRACTICE_A, archived: false })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("replaces an index that has the partial index's name but other options", async () => {
    await Acts.collection.dropIndexes();
    await Acts.collection.createIndex({ ...ACT_NAME_INDEX }, { name: ACT_NAME_INDEX_OPTIONS.name });

    const result = await migrateActArchive();

    expect(result).toMatchObject({ created: true, dropped: 1 });
    expect(await nameIndexes()).toEqual([
      { name: ACT_NAME_INDEX_OPTIONS.name, unique: true, partialFilterExpression: { archived: false } },
    ]);
  });
});
