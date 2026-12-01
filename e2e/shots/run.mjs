#!/usr/bin/env node
/**
 * Command line of the screenshot tool (see README.md).
 *
 *   pnpm shots [folder] [--keep] [--only <regex>]
 *   pnpm shots --stop
 *
 * `folder`: where the PNGs and index.json go (default: the "before" folder of
 * the UI pass, outside the repository). `--keep` leaves the stack running
 * afterwards and reuses it next time; `--stop` stops a kept stack; `--only`
 * keeps the screens whose "<app>-<screen>" matches the expression.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const DEFAULT_FOLDER = "C:/Users/Dreki/Dev/orchestrator/dental-clinic/ui/before";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args[at + 1];
};
const only = valueOf("--only");
const positional = args.filter((arg, at) => !arg.startsWith("--") && args[at - 1] !== "--only");

const env = { ...process.env };
if (flag("--keep")) env.SHOTS_KEEP = "1";
if (flag("--stop")) env.SHOTS_STOP = "1";
if (only) env.SHOTS_ONLY = only;
env.SHOTS_OUT = path.resolve(positional[0] ?? DEFAULT_FOLDER);

const cli = require.resolve("@playwright/test/cli");
const result = spawnSync(
  process.execPath,
  [cli, "test", "--config", path.join(here, "playwright.config.ts"), flag("--stop") ? "stop" : "capture"],
  { cwd: path.resolve(here, ".."), env, stdio: "inherit" }
);
process.exit(result.status ?? 1);
