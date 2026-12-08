/**
 * Creating a practice (no route yet: the start-up step uses it, and the
 * doctor applications of a later step will): the slug is derived from the
 * name, with a numeric suffix on collision.
 */
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Practices from "models/practices";
import { createPractice as insertPractice, unique, useTestDatabase } from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import { createPractice } from ".";

useTestDatabase();

describe("createPractice", () => {
  it("derives a lower-case, URL-safe slug from the name", async () => {
    const marker = unique();

    const practice = await createPractice({ name: `  Clinique Élysée ${marker} ` });

    expect(practice.name).toBe(`Clinique Élysée ${marker}`);
    expect(practice.slug).toBe(`clinique-elysee-${marker}`);
    expect(practice.status).toBe("ACTIVE");
  });

  it("numbers the slug when the base is taken: -2, then -3", async () => {
    const name = `Smile ${unique()}`;

    const first = await createPractice({ name });
    const second = await createPractice({ name });
    const third = await createPractice({ name: name.toUpperCase() });

    expect([first.slug, second.slug, third.slug]).toEqual([
      first.slug,
      `${first.slug}-2`,
      `${first.slug}-3`,
    ]);
  });

  it("takes the first free number when one in the middle is free", async () => {
    const base = `gap-${unique()}`;
    await insertPractice({ name: "x", slug: base });
    await insertPractice({ name: "x", slug: `${base}-3` });

    const practice = await createPractice({ name: base });

    expect(practice.slug).toBe(`${base}-2`);
  });

  it("is not confused by a slug that only starts like the base", async () => {
    const base = `prefix-${unique()}`;
    await insertPractice({ name: "x", slug: `${base}-clinic` });

    const practice = await createPractice({ name: base });

    expect(practice.slug).toBe(base);
  });

  it("retries with the next number when a concurrent create took the slug", async () => {
    const name = `Race ${unique()}`;
    const base = name.toLowerCase().replace(" ", "-");
    // The first lookup sees no slug taken; then another create takes the base.
    const original = Practices.find.bind(Practices);
    const find = vi.spyOn(Practices, "find");
    find.mockImplementationOnce((filter, projection) =>
      Object.assign(original(filter, projection), {
        lean: async () => {
          await insertPractice({ name, slug: base });
          return [];
        },
      })
    );

    const practice = await createPractice({ name });

    find.mockRestore();
    expect(practice.slug).toBe(`${base}-2`);
  });

  it("keeps the given id, address and phone number", async () => {
    const _id = fakeObjectId();

    const practice = await createPractice(
      {
        name: `With id ${unique()}`,
        address: { city: "Tunis" },
        phoneNumber: "71 000 000",
      },
      { _id }
    );

    expect(await Practices.findById(_id).lean()).toMatchObject({
      _id: practice._id,
      address: { city: "Tunis" },
      phoneNumber: "71 000 000",
    });
  });

  it("does not retry a duplicate id", async () => {
    const _id = fakeObjectId();
    await createPractice({ name: `First ${unique()}` }, { _id });

    await expect(
      createPractice({ name: `Second ${unique()}` }, { _id })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("is backed by a unique index on slug", async () => {
    const slug = `unique-${unique()}`;
    await insertPractice({ slug });

    await expect(insertPractice({ slug })).rejects.toMatchObject({ code: 11000 });
  });
});
