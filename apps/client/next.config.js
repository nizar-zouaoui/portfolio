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
};
