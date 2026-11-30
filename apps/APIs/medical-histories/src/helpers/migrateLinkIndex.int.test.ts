import MedicalHistories, {
  MEDICAL_HISTORY_LINK_INDEX_OPTIONS,
} from "models/medical-histories";
import { useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

import { migrateLinkIndex } from "helpers/migrateLinkIndex";

useTestDatabase();

const NAME = MEDICAL_HISTORY_LINK_INDEX_OPTIONS.name;

const linkIndex = async () =>
  (await MedicalHistories.collection.indexes()).find((index) => index.name === NAME);

const dropIfThere = async () => {
  if (await linkIndex()) await MedicalHistories.collection.dropIndex(NAME);
};

describe("migrateLinkIndex", () => {
  it("creates the unique partial index when it is missing, and a second run changes nothing", async () => {
    await dropIfThere();

    const first = await migrateLinkIndex();
    const second = await migrateLinkIndex();

    expect(first).toEqual({ created: true, dropped: 0 });
    expect(second).toEqual({ created: false, dropped: 0 });
    expect(await linkIndex()).toMatchObject({
      key: { practiceId: 1, linkedUserId: 1 },
      unique: true,
      partialFilterExpression: { linkedUserId: { $exists: true } },
    });
  });

  it("replaces an index of that key with other options", async () => {
    await dropIfThere();
    await MedicalHistories.collection.createIndex({ practiceId: 1, linkedUserId: 1 }, { name: "hand_made" });

    const result = await migrateLinkIndex();

    expect(result).toEqual({ created: true, dropped: 1 });
    expect(await linkIndex()).toMatchObject({ unique: true });
    const names = (await MedicalHistories.collection.indexes()).map((index) => index.name);
    expect(names).not.toContain("hand_made");
    expect(await migrateLinkIndex()).toEqual({ created: false, dropped: 0 });
  });

  it("leaves the other indexes and the documents alone", async () => {
    await MedicalHistories.create({ practiceId: "0000000000000000000000a1" });
    const before = (await MedicalHistories.collection.indexes()).map((index) => index.name).sort();
    const documents = await MedicalHistories.find().sort({ _id: 1 }).lean();

    await migrateLinkIndex();

    expect((await MedicalHistories.collection.indexes()).map((index) => index.name).sort()).toEqual(before);
    expect(await MedicalHistories.find().sort({ _id: 1 }).lean()).toEqual(documents);
  });
});
