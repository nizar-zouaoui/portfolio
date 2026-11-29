/** Builds an unsigned JWT-shaped string with the given payload (tests only). */
export const makeToken = (payload: unknown) => {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.signature`;
};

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
