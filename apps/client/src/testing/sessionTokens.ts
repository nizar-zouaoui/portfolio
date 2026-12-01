/**
 * Access tokens as the fake auth API of the tests answers them: JWT-shaped,
 * with the claims every token has and a session id, but not signed (the
 * session code reads the session id of a token the auth API just answered
 * without verifying it; everything that trusts a token verifies it).
 */
export const TEST_SESSION_ID = "0123456789abcdef01234567";

const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** The access token the fake auth API answers for `name` (a refresh token or a login). */
export const accessFor = (name: string, sid: string = TEST_SESSION_ID) =>
  `${part({ alg: "HS256", typ: "JWT" })}.${part({
    userId: "0000000000000000000000u1".replace("u1", "a1"),
    email: "doctor@example.com",
    role: { name: "DOCTOR", accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }] },
    practiceId: "0000000000000000000000a1",
    sid,
    exp: 1_893_457_800,
    for: name,
  })}.not-signed`;
