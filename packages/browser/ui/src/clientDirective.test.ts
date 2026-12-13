import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The patient site is a Next.js app: its server components import these
 * packages, and a module that calls a client-only hook must say so with
 * "use client" or the production build fails. Unit tests and the dashboard
 * do not notice a missing directive, so this test does.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const roots = [here, path.join(here, "..", "..", "Toast"), path.join(here, "..", "..", "Authenticator")];
const SKIPPED = /node_modules|[\\/](gallery|testing|coverage)[\\/]|\.test\.|\.d\.ts$/;

const sources = (folder: string): string[] =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (SKIPPED.test(full + (entry.isDirectory() ? path.sep : ""))) return [];
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });

const usesClientHook = (code: string) =>
  [...code.matchAll(/\b(use[A-Z]\w*)\s*(?:<[^>(]*>)?\(/g)].some((match) => match[1] !== "useId") ||
  /createContext\(/.test(code);

describe("client directive", () => {
  const files = roots.flatMap(sources);

  it("finds the shared packages' sources", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("marks every module that calls a client-only hook with \"use client\"", () => {
    const missing = files.filter((file) => {
      const code = fs.readFileSync(file, "utf8");
      return usesClientHook(code) && !/^\s*["']use client["'];?/.test(code);
    });
    expect(missing.map((file) => path.relative(path.join(here, "..", ".."), file))).toEqual([]);
  });
});
