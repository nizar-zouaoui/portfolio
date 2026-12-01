/**
 * The notifications API is for other services only: the Nginx gateway, the
 * only way in from a browser, has no route to it (no location, no upstream
 * on its port).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const NGINX_DIR = path.resolve(__dirname, "../../../../nginx");

const configFiles = (directory: string): string[] =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return configFiles(full);
    return entry.name.endsWith(".conf") ? [full] : [];
  });

describe("the gateway", () => {
  it("has no route to the notifications API", () => {
    const files = configFiles(NGINX_DIR);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/notifications/i);
      expect(text, file).not.toMatch(/:4008\b/);
    }
  });
});
