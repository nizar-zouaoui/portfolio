import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";

/**
 * The claims the Next server's session routes answer for an account (tests
 * only). The dashboard never holds or decodes a token: it gets these.
 */
export const makeClaims = (payload: Record<string, unknown>): SessionClaims => ({
  userId: "u0",
  email: "someone@example.com",
  username: null,
  role: { name: "USER", accessResources: [] },
  practiceId: null,
  emailConfirmed: true,
  accessTokenExpiresAt: "2999-01-01T00:00:00.000Z",
  sessionExpiresAt: null,
  ...(payload as Partial<SessionClaims>),
});

export type Claims = SessionClaims;

export const GOD_PAYLOAD = {
  userId: "u1",
  email: "god@example.com",
  role: {
    name: "GOD",
    accessResources: [{ resource: "*", accessPrivilege: "*" }],
  },
};

export const DOCTOR_PAYLOAD = {
  userId: "u2",
  email: "doctor@example.com",
  role: {
    name: "DOCTOR",
    accessResources: [
      { resource: "PATIENTS", accessPrivilege: "READ_ALL" },
      { resource: "ACTS", accessPrivilege: "READ_ALL" },
    ],
  },
};

export const USER_PAYLOAD = {
  userId: "u3",
  email: "new@example.com",
  role: {
    name: "USER",
    accessResources: [{ resource: "USERS", accessPrivilege: "READ" }],
  },
};
