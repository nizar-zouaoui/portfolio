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
  // The email confirmation page is opened from a link whose fragment holds
  // a one-time token: nothing of its address may leave in a Referer header
  // (browsers never send the fragment, and the page removes it at once; this
  // also covers the path and anything else).
  async headers() {
    return [
      {
        source: "/confirm-email",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};
