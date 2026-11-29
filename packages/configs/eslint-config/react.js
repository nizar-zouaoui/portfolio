// React preset: shared browser packages. Adds React Hooks (with the React
// Compiler rules of eslint-plugin-react-hooks 7) and JSX accessibility basics.
import { defineConfig } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

import base from "./base.js";
import { prettier, reactAdjustments } from "./shared.js";

export default defineConfig([
  base,
  {
    name: "@nizar-repo/react",
    files: ["**/*.{js,jsx,mjs,ts,tsx}"],
    extends: [
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  reactAdjustments,
  prettier,
]);
