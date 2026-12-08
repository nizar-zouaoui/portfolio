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
  // `next dev` keeps its build cache on disk between runs by default. With
  // Next 16.4 that cache can leave the dev server, after a restart with a
  // tab still open, in a state where every page reloads itself without end
  // (https://github.com/vercel/next.js/issues/100251, open). Without the
  // cache a restart compiles from scratch, which costs a few seconds. Remove
  // this once a Next release fixes the issue. It only concerns `next dev`.
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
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
