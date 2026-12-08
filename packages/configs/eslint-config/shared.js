// Pieces shared by every preset in this package.
import { globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import turbo from "eslint-plugin-turbo";
import unusedImports from "eslint-plugin-unused-imports";

/** Build output, caches and generated files are never linted. */
export const ignores = globalIgnores(
  [
    "**/node_modules/",
    "**/build/",
    "**/dist/",
    "**/coverage/",
    "**/.turbo/",
    "**/.next/",
    "**/next-env.d.ts",
  ],
  "@nizar-repo/ignores"
);

/** Import order and unused-import removal (both autofixable). */
export const imports = {
  name: "@nizar-repo/imports",
  plugins: {
    "simple-import-sort": simpleImportSort,
    "unused-imports": unusedImports,
  },
  rules: {
    // unused-imports/no-unused-vars replaces the core and typescript-eslint
    // rules so that unused imports get their own autofixable rule.
    "no-unused-vars": "off",
    "@typescript-eslint/no-unused-vars": "off",
    "unused-imports/no-unused-imports": "error",
    "unused-imports/no-unused-vars": [
      "error",
      {
        vars: "all",
        varsIgnorePattern: "^_",
        args: "after-used",
        argsIgnorePattern: "^_",
        caughtErrors: "none",
      },
    ],
    "simple-import-sort/exports": "error",
    "simple-import-sort/imports": [
      "error",
      {
        groups: [
          // React
          ["^react"],
          // external libraries and side-effect imports
          ["^@?\\w", "^\\u0000"],
          // Next
          ["^next"],
          // stylesheets
          ["^.+\\.s?css$"],
          // static data
          ["^data", "^constants"],
          // components
          ["^components", "^container"],
          // lib and hooks
          ["^lib", "^hooks", "^helpers"],
          // stores
          ["^store", "^_redux"],
          // types
          ["^types"],
          // anything else
          ["^"],
          // relative paths, up to three levels
          [
            "^\\./?$",
            "^\\.(?!/?$)",
            "^\\.\\./?$",
            "^\\.\\.(?!/?$)",
            "^\\.\\./\\.\\./?$",
            "^\\.\\./\\.\\.(?!/?$)",
            "^\\.\\./\\.\\./\\.\\./?$",
            "^\\.\\./\\.\\./\\.\\.(?!/?$)",
          ],
        ],
      },
    ],
  },
};

/** Environment variables must be declared in turbo.json. */
export const turboEnv = {
  name: "@nizar-repo/turbo",
  plugins: { turbo },
  rules: {
    // Warning, not error: the APIs read variables (DATABASE_URI, PORT, ...)
    // that Turbo only passes through in loose mode. Declaring them changes
    // Turbo's task hashing and environment filtering, a decision outside a
    // lint migration.
    "turbo/no-undeclared-env-vars": "warn",
  },
};

/**
 * typescript-eslint adjustments, applied to TypeScript files.
 * Each one makes a rule stricter, keeps its finding visible (warning) or
 * narrows it; none turns a rule off.
 */
export const typescriptAdjustments = {
  name: "@nizar-repo/typescript-adjustments",
  files: ["**/*.{ts,tsx,mts,cts}"],
  rules: {
    // Error: the code has no explicit `any` left, production and tests; a
    // value whose type is not known is `unknown` and narrowed by a check.
    "@typescript-eslint/no-explicit-any": "error",
    // Error: no forced cast either. `x as never` and `x as unknown as T`
    // tell the compiler to stop checking; give the value its real type, or
    // build a complete value of the type (tests use typed builders).
    "no-restricted-syntax": [
      "error",
      {
        selector: "TSAsExpression[typeAnnotation.type='TSNeverKeyword']",
        message:
          "No `as never`: give the value its real type instead of switching the check off.",
      },
      {
        selector:
          "TSAsExpression > TSAsExpression[typeAnnotation.type=/^TS(Unknown|Any)Keyword$/]",
        message:
          "No `as unknown as T`: give the value its real type, or build a complete value of T.",
      },
    ],
    // Error: no comment that silences the compiler.
    "@typescript-eslint/ban-ts-comment": [
      "error",
      { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true },
    ],
    // The model packages declare `interface IXDocument extends IX {}` on
    // purpose (a named document type to extend later); allow an empty
    // interface that extends exactly one type. Empty `{}` types stay errors.
    "@typescript-eslint/no-empty-object-type": [
      "error",
      { allowInterfaces: "with-single-extends" },
    ],
  },
};

/**
 * React adjustments, applied after the React Hooks and JSX a11y configs.
 * Each finding below needs a markup change or a refactor whose behaviour has
 * to be checked by hand, so it stays visible as a warning.
 */
export const reactAdjustments = {
  name: "@nizar-repo/react-adjustments",
  files: ["**/*.{js,jsx,mjs,ts,tsx}"],
  rules: {
    // React Compiler diagnostics new in eslint-plugin-react-hooks 7. They flag
    // existing patterns (setState in effects that sync state, refs read
    // during render, components created inside render); rewriting them
    // changes render timing.
    "react-hooks/set-state-in-effect": "warn",
    "react-hooks/refs": "warn",
    "react-hooks/static-components": "warn",
    // Accessibility findings whose fix is a markup change (label `htmlFor`
    // ids, keyboard handlers and roles on clickable divs).
    "jsx-a11y/label-has-associated-control": "warn",
    "jsx-a11y/click-events-have-key-events": "warn",
    "jsx-a11y/no-static-element-interactions": "warn",
    "jsx-a11y/no-noninteractive-element-interactions": "warn",
    "jsx-a11y/role-has-required-aria-props": "warn",
  },
};

/** Turns off every stylistic rule that Prettier owns. Keep last. */
export { prettier };
