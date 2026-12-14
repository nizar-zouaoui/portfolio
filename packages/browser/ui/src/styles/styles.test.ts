/**
 * The design system's stylesheet in this package: the generated token files
 * are up to date with docs/design/tokens.json, the entry file loads every
 * component file, and nothing is loaded from another host.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  compileTailwindTheme,
  generatedFiles,
  readTokens,
} from "../../scripts/build-tokens.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file: string) =>
  readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const cssDir = path.join(here, "css");
const componentFiles = readdirSync(cssDir)
  .filter((file) => file.endsWith(".css"))
  .sort();
const tokens = readTokens();

describe("generated token files", () => {
  it.each(generatedFiles(tokens).map((file) => [path.basename(file.path), file]))(
    "%s is up to date with docs/design/tokens.json (run `pnpm tokens` in packages/browser/ui)",
    (_name, file) => {
      expect(read(file.path)).toBe(file.content);
    }
  );

  it("switches the colour and shadow tokens on data-theme", () => {
    const css = read(path.join(here, "tokens.css"));
    expect(css).toContain(':root, [data-theme="light"] {');
    expect(css).toContain('[data-theme="dark"] {');
    expect(css).toContain(".text-intro {");
  });

  it("binds every Tailwind colour, space, radius and shadow to a token variable", () => {
    const theme = compileTailwindTheme(tokens);
    const bound = theme
      .split("@theme inline reference {")[1]
      .split("\n")
      .filter((line) => /^\s+--/.test(line));
    for (const line of bound) {
      expect(line).toMatch(/: (var\(--[\w-]+\)|0px);$/);
    }
    expect(theme).toContain("--color-surface: var(--surface);");
    expect(theme).toContain("--spacing-4: var(--space-16);");
    expect(theme).toContain("--spacing-0_5: var(--space-2);");
    expect(theme).toContain("--radius-12: var(--radius-12);");
    expect(theme).toContain("--shadow-2: var(--shadow-2);");
  });

  it("has no type class that a Tailwind colour utility would also produce", () => {
    const styles: { name: string }[] = tokens.type.groups.flatMap(
      (group: { styles: { name: string }[] }) => group.styles
    );
    const colours = new Set(
      tokens.color.tokens.map((token: { name: string }) => `text-${token.name}`)
    );
    for (const style of styles) {
      expect(colours.has(style.name)).toBe(false);
    }
  });
});

describe("the stylesheet entry file", () => {
  const index = read(path.join(here, "index.css"));

  it("loads the fonts, the tokens, the browser defaults and every component file, in order", () => {
    const imports = [...index.matchAll(/@import "\.\/([^"]+)"/g)].map(
      (match) => match[1]
    );
    expect(imports).toEqual([
      "fonts.css",
      "tokens.css",
      "browser-defaults.css",
      ...componentFiles.map((file) => `css/${file}`),
    ]);
  });

  it("puts the tokens, the browser defaults and the dn- classes in Tailwind's components layer", () => {
    const layered = index.match(/ layer\(components\);/g) ?? [];
    expect(layered).toHaveLength(componentFiles.length + 2);
  });

  it("rolls the dn- markup back to browser defaults with zero specificity, svg left out", () => {
    const css = read(path.join(here, "browser-defaults.css"));
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").trim();
    for (const selector of rules.split("{")[0].split(/,\n/)) {
      expect(selector.trim()).toMatch(/^:where\(/);
    }
    expect(rules).toContain("all: revert;");
    expect(rules).toContain(":not(svg, svg *");
  });

  it("keeps the preview-only rules out", () => {
    for (const file of componentFiles) {
      expect(read(path.join(cssDir, file))).not.toMatch(/\.dn-(demo|preview)\b/);
    }
  });
});

describe("component rules", () => {
  it("lets a card's value (an email address) break anywhere, so it never widens a phone's page", () => {
    const css = read(path.join(cssDir, "47-Card.css"));
    const rule = css.split(".dn-card__def {")[1].split("}")[0];
    expect(rule).toContain("overflow-wrap: anywhere;");
  });
});

describe("assets", () => {
  const styleFiles = [
    ...readdirSync(here).filter((file) => file.endsWith(".css")),
    ...componentFiles.map((file) => `css/${file}`),
  ];

  it.each(styleFiles)("%s loads nothing from another host", (file) => {
    const css = read(path.join(here, file));
    expect(css).not.toMatch(/https?:\/\/|url\(\s*["']?\/\//);
    expect(css).not.toContain("fonts.googleapis.com");
    expect(css).not.toContain("fonts.gstatic.com");
  });

  it("serves Nunito Sans from the font files in this package, with its licence", () => {
    const fonts = read(path.join(here, "fonts.css"));
    const files = [...fonts.matchAll(/url\("\.\.\/fonts\/([^"]+)"\)/g)].map(
      (match) => match[1]
    );
    expect(files.sort()).toEqual([
      "NunitoSans-Italic-latin-ext.woff2",
      "NunitoSans-Italic-latin.woff2",
      "NunitoSans-latin-ext.woff2",
      "NunitoSans-latin.woff2",
    ]);
    for (const file of [...files, "OFL.txt"]) {
      expect(existsSync(path.join(here, "../fonts", file))).toBe(true);
    }
  });

  it("uses the system's one breakpoint (phone below 600px) in every media query", () => {
    for (const file of componentFiles) {
      const queries = read(path.join(cssDir, file)).match(/@media[^{]+/g) ?? [];
      for (const query of queries) {
        expect(query.trim()).toMatch(
          /^@media \((max-width: 599px|prefers-reduced-motion: reduce)\)$/
        );
      }
    }
  });
});
