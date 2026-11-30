import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import Acts from "models/acts";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe("Acts model (test database)", () => {
  beforeAll(() => connectTestDatabase(mongoose));
  afterAll(() => dropTestDatabase(mongoose));

  it("saves an act and reads it back", async () => {
    const created = await Acts.create({
      name: "  Scaling  ",
      price: 80,
      description: "Tartar removal",
      practiceId: "0000000000000000000000a1",
    });

    const found = await Acts.findById(created._id).lean();

    expect(found).toMatchObject({
      name: "Scaling", // trimmed by the schema
      price: 80,
      description: "Tartar removal",
      practiceId: "0000000000000000000000a1",
    });
  });

  it("refuses an act without a practice", async () => {
    await expect(
      Acts.create({ name: "No practice", price: 1, description: "x" })
    ).rejects.toThrow(/practiceId/);
  });
});
