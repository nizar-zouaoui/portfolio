import { describe, expect, it } from "vitest";

import { claimsOpenDashboard } from "./dashboardAccess";

const role = (name: string, ...resources: [string, string][]) => ({
  role: {
    name,
    accessResources: resources.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege })),
  },
});

describe("claimsOpenDashboard", () => {
  it("refuses a patient and a dentist whose application is not approved (USER)", () => {
    expect(claimsOpenDashboard(role("USER", ["APPOINTMENTS", "READ"]))).toBe(false);
    expect(claimsOpenDashboard(role("USER"))).toBe(false);
  });

  it("refuses READ on patients (only READ_ALL opens the clinic pages)", () => {
    expect(claimsOpenDashboard(role("X", ["PATIENTS", "READ"]))).toBe(false);
  });

  it("accepts a doctor, an administrator (READ_ALL on PATIENTS) and GOD", () => {
    expect(claimsOpenDashboard(role("DOCTOR", ["PATIENTS", "READ_ALL"]))).toBe(true);
    expect(claimsOpenDashboard(role("ADMIN", ["PATIENTS", "READ_ALL"]))).toBe(true);
    expect(claimsOpenDashboard(role("GOD"))).toBe(true);
  });

  it("refuses missing claims", () => {
    expect(claimsOpenDashboard(null)).toBe(false);
    expect(claimsOpenDashboard(undefined)).toBe(false);
  });
});
