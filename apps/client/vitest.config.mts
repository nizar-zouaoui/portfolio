import { browserPreset } from "@nizar-repo/vitest-config/browser";

export default browserPreset({
  resolve: {
    alias: {
      // Next resolves "server-only" itself (the package is not installed):
      // to an empty module on the server, to one that throws in browser
      // bundles. Tests run server modules, so they get the empty one.
      "server-only": "next/dist/compiled/server-only/empty.js",
    },
  },
});
