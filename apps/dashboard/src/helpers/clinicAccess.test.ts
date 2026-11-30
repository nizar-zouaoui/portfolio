import {
  DOCTOR_PAYLOAD,
  GOD_PAYLOAD,
  makeToken,
  USER_PAYLOAD,
} from "testing/token";
import { describe, expect, it } from "vitest";

import {
  decodeTokenPayload,
  hasClinicAccess,
  hasPrivilege,
  READ_ALL_PRACTICES,
  READ_OWN_PRACTICE,
  tokenHasClinicAccess,
  WRITE_ALL_PRACTICES,
  WRITE_OWN_PRACTICE,
} from "helpers/clinicAccess";

describe("decodeTokenPayload", () => {
  it("reads the payload of a token", () => {
    expect(decodeTokenPayload(makeToken(DOCTOR_PAYLOAD))).toEqual(
      DOCTOR_PAYLOAD
    );
  });

  it("reads a payload with non-ASCII characters", () => {
    const payload = { email: "zoé@example.com", userId: "é" };
    expect(decodeTokenPayload(makeToken(payload))).toEqual(payload);
  });

  it.each([null, undefined, "", "abc", "a.b", "a.b.c.d", "a..c"])(
    "returns null for the malformed token %j",
    (token) => {
      expect(decodeTokenPayload(token)).toBeNull();
    }
  );

  it("returns null when the payload is not valid base64 JSON", () => {
    expect(decodeTokenPayload("a.!!!.c")).toBeNull();
    expect(decodeTokenPayload(`a.${btoa("not json")}.c`)).toBeNull();
  });

  it("returns null when the payload is not an object", () => {
    expect(decodeTokenPayload(makeToken([1, 2]))).toBeNull();
    expect(decodeTokenPayload(makeToken("text"))).toBeNull();
    expect(decodeTokenPayload(makeToken(null))).toBeNull();
  });
});

describe("hasClinicAccess", () => {
  it("is true for the GOD role", () => {
    expect(hasClinicAccess(GOD_PAYLOAD)).toBe(true);
  });

  it("is true for a role that can read all patients", () => {
    expect(hasClinicAccess(DOCTOR_PAYLOAD)).toBe(true);
  });

  it("is false for a freshly signed-up account", () => {
    expect(hasClinicAccess(USER_PAYLOAD)).toBe(false);
  });

  it("is false when the role can only read own patients", () => {
    expect(
      hasClinicAccess({
        role: {
          name: "X",
          accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ" }],
        },
      })
    ).toBe(false);
  });

  it("is false when READ_ALL is on another resource", () => {
    expect(
      hasClinicAccess({
        role: {
          name: "X",
          accessResources: [{ resource: "ACTS", accessPrivilege: "READ_ALL" }],
        },
      })
    ).toBe(false);
  });

  it("is false without a role, a payload, or a list of resources", () => {
    expect(hasClinicAccess(null)).toBe(false);
    expect(hasClinicAccess({})).toBe(false);
    expect(hasClinicAccess({ role: { name: "X" } })).toBe(false);
  });

  it("does not trust a role name other than GOD", () => {
    expect(
      hasClinicAccess({ role: { name: "god", accessResources: [] } })
    ).toBe(false);
  });
});

describe("tokenHasClinicAccess", () => {
  it("combines decoding and the check", () => {
    expect(tokenHasClinicAccess(makeToken(DOCTOR_PAYLOAD))).toBe(true);
    expect(tokenHasClinicAccess(makeToken(USER_PAYLOAD))).toBe(false);
    expect(tokenHasClinicAccess(null)).toBe(false);
    expect(tokenHasClinicAccess("garbage")).toBe(false);
  });
});

describe("hasPrivilege", () => {
  const doctor = {
    practiceId: "000000000000000000000001",
    role: {
      name: "DOCTOR",
      accessResources: [
        { resource: "PRACTICES", accessPrivilege: "READ" },
        { resource: "PRACTICES", accessPrivilege: "WRITE" },
      ],
    },
  };

  it("grants exactly the privileges the role lists", () => {
    expect(hasPrivilege(doctor, READ_OWN_PRACTICE)).toBe(true);
    expect(hasPrivilege(doctor, WRITE_OWN_PRACTICE)).toBe(true);
  });

  it("keeps privileges literal: READ does not imply READ_ALL", () => {
    expect(hasPrivilege(doctor, READ_ALL_PRACTICES)).toBe(false);
    expect(hasPrivilege(doctor, WRITE_ALL_PRACTICES)).toBe(false);
  });

  it("grants everything to GOD", () => {
    expect(hasPrivilege(GOD_PAYLOAD, READ_ALL_PRACTICES)).toBe(true);
    expect(hasPrivilege(GOD_PAYLOAD, WRITE_ALL_PRACTICES)).toBe(true);
  });

  it("ignores wildcards on a role other than GOD", () => {
    expect(
      hasPrivilege(
        { role: { name: "DOCTOR", accessResources: [{ resource: "*", accessPrivilege: "*" }] } },
        READ_OWN_PRACTICE
      )
    ).toBe(false);
  });

  it("grants nothing without a role", () => {
    expect(hasPrivilege(null, READ_OWN_PRACTICE)).toBe(false);
    expect(hasPrivilege({}, READ_OWN_PRACTICE)).toBe(false);
  });

  it("reads the practiceId of a token", () => {
    expect(decodeTokenPayload(makeToken(doctor))?.practiceId).toBe(
      "000000000000000000000001"
    );
  });
});
