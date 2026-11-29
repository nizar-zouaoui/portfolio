// Base TypeScript preset: ESLint and typescript-eslint recommended rules
// (not type-aware), import sorting, unused-import removal, Turbo env check.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";

import tseslint from "typescript-eslint";

import {
  ignores,
  imports,
  prettier,
  turboEnv,
  typescriptAdjustments,
} from "./shared.js";

export default defineConfig([
  ignores,
  js.configs.recommended,
  tseslint.configs.recommended,
  typescriptAdjustments,
  imports,
  turboEnv,
  prettier,
]);
