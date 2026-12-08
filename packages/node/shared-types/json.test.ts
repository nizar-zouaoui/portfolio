import { describe, expectTypeOf, it } from "vitest";

import type { Jsonified } from "./json";

/** Stands for a Mongo ObjectId: what JSON uses of it is its toJSON(). */
class FakeObjectId {
  constructor(private readonly hex: string) {}
  toJSON(): string {
    return this.hex;
  }
  toHexString(): string {
    return this.hex;
  }
}

describe("Jsonified (type level)", () => {
  it("turns a Date and an id with toJSON() into strings", () => {
    expectTypeOf<Jsonified<Date>>().toEqualTypeOf<string>();
    expectTypeOf<Jsonified<FakeObjectId>>().toEqualTypeOf<string>();
  });

  it("converts what a toJSON() returns in turn", () => {
    type Wrapped = { toJSON(): { at: Date; id: FakeObjectId } };
    expectTypeOf<Jsonified<Wrapped>>().toEqualTypeOf<{ at: string; id: string }>();
  });

  it("keeps strings, numbers, booleans, null, undefined and unknown", () => {
    expectTypeOf<Jsonified<string>>().toEqualTypeOf<string>();
    expectTypeOf<Jsonified<"a" | "b">>().toEqualTypeOf<"a" | "b">();
    expectTypeOf<Jsonified<number>>().toEqualTypeOf<number>();
    expectTypeOf<Jsonified<boolean>>().toEqualTypeOf<boolean>();
    expectTypeOf<Jsonified<null>>().toEqualTypeOf<null>();
    expectTypeOf<Jsonified<undefined>>().toEqualTypeOf<undefined>();
    expectTypeOf<Jsonified<unknown>>().toEqualTypeOf<unknown>();
  });

  it("converts each member of a union", () => {
    expectTypeOf<Jsonified<Date | null>>().toEqualTypeOf<string | null>();
    expectTypeOf<Jsonified<Date | number>>().toEqualTypeOf<string | number>();
    expectTypeOf<Jsonified<{ a: Date } | { b: FakeObjectId }>>().toEqualTypeOf<
      { a: string } | { b: string }
    >();
  });

  it("keeps optional, nullable and readonly members", () => {
    type Stored = {
      readonly _id: FakeObjectId;
      createdAt?: Date;
      archivedAt: Date | null;
      note?: string | null;
    };
    expectTypeOf<Jsonified<Stored>>().toEqualTypeOf<{
      readonly _id: string;
      createdAt?: string;
      archivedAt: string | null;
      note?: string | null;
    }>();
  });

  it("converts arrays, readonly arrays and tuples element by element", () => {
    expectTypeOf<Jsonified<Date[]>>().toEqualTypeOf<string[]>();
    expectTypeOf<Jsonified<readonly Date[]>>().toEqualTypeOf<readonly string[]>();
    expectTypeOf<Jsonified<[Date, number]>>().toEqualTypeOf<[string, number]>();
    expectTypeOf<Jsonified<{ slots?: Date[] }>>().toEqualTypeOf<{ slots?: string[] }>();
  });

  it("converts nested objects and records", () => {
    type Stored = {
      mail: { dueAt?: Date; owed?: string[] };
      acts: { id: string; at: Date }[];
    };
    expectTypeOf<Jsonified<Stored>>().toEqualTypeOf<{
      mail: { dueAt?: string; owed?: string[] };
      acts: { id: string; at: string }[];
    }>();
    expectTypeOf<Jsonified<Record<string, Date>>>().toEqualTypeOf<Record<string, string>>();
  });

  it("leaves a value that is already JSON as it is", () => {
    type Page = { items: { _id: string; at: string }[]; totalCount: number };
    expectTypeOf<Jsonified<Page>>().toEqualTypeOf<Page>();
    expectTypeOf<Jsonified<Jsonified<{ at: Date }>>>().toEqualTypeOf<{ at: string }>();
  });
});
