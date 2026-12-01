/** @type {import('next').NextConfig} */
module.exports = {
  // Internal workspace packages are consumed as TypeScript source, so Next
  // must compile them. List every one the client imports, directly or
  // through another internal package.
  transpilePackages: [
    "@nizar-repo/ui",
    "@nizar-repo/authenticator",
    "@nizar-repo/toast",
    "@nizar-repo/auth-sdk",
    "@nizar-repo/server-sdk",
    "@nizar-repo/auth-types",
    "@nizar-repo/shared-types",
  ],
  // The email confirmation and password reset pages are opened from a link
  // whose fragment holds a one-time token: nothing of their address may
  // leave in a Referer header (browsers never send the fragment, and the
  // pages remove it at once; this also covers the path and anything else).
  async headers() {
    return ["/confirm-email", "/reset-password"].map((source) => ({
      source,
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    }));
  },
};
