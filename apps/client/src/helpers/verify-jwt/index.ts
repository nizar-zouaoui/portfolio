async function verifyJwt(token: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);

  // Import the secret as an HMAC key
  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  // Split the token into header, payload, and signature
  const [header, payload, signature] = token.split(".");

  const data = `${header}.${payload}`;
  // The proxy runs on Node.js, whose atob() rejects the base64url alphabet
  // ("-", "_") that JWT signatures use. The Edge runtime of the former
  // middleware accepted it, so map it to standard base64 to keep the same
  // result.
  const base64Signature = signature.replace(/-/g, "+").replace(/_/g, "/");
  const signatureBuffer = Uint8Array.from(atob(base64Signature), (c) =>
    c.charCodeAt(0)
  );

  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    signatureBuffer,
    new TextEncoder().encode(data)
  );

  return valid;
}
export default verifyJwt;
