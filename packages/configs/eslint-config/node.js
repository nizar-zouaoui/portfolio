// Node preset: the APIs, node packages, SDKs and config packages.
import { defineConfig } from "eslint/config";
import globals from "globals";

import base from "./base.js";

export default defineConfig([
  base,
  {
    name: "@nizar-repo/node",
    languageOptions: { globals: { ...globals.node } },
  },
]);
