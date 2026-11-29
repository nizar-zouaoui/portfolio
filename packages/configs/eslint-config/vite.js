// Vite + React app preset (dashboard): the React preset plus React Refresh.
import { defineConfig } from "eslint/config";
import reactRefresh from "eslint-plugin-react-refresh";

import react from "./react.js";

export default defineConfig([
  react,
  {
    name: "@nizar-repo/vite",
    files: ["**/*.{jsx,tsx}"],
    extends: [reactRefresh.configs.vite],
  },
]);
