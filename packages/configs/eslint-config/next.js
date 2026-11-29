// Next.js app preset (client): the official eslint-config-next flat configs
// (Next, React, React Hooks, JSX a11y and typescript-eslint recommended rules)
// plus the shared import, unused-import and Turbo rules.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

import {
  ignores,
  imports,
  prettier,
  reactAdjustments,
  turboEnv,
  typescriptAdjustments,
} from "./shared.js";

export default defineConfig([
  ignores,
  js.configs.recommended,
  nextVitals,
  nextTs,
  typescriptAdjustments,
  reactAdjustments,
  imports,
  turboEnv,
  prettier,
]);
