#!/usr/bin/env node
/**
 * Fails when a picture of the screenshot tool is wider than the window it was
 * taken in (a page wider than the window: a sideways scrollbar).
 *
 *   pnpm --filter @nizar-repo/e2e shots:widths [folder]
 *
 * Reads `index.json` of the folder (the viewport width of every file) and the
 * width written in each PNG's header; prints the pictures that are too wide.
 */
import fs from "node:fs";
import path from "node:path";

const DEFAULT_FOLDER =
  "C:/Users/Dreki/Dev/orchestrator/dental-clinic/ui/before";
const folder = path.resolve(process.argv[2] ?? DEFAULT_FOLDER);

/** The width in a PNG's IHDR chunk: bytes 16 to 19, big-endian. */
const pngWidth = (file) => {
  const handle = fs.openSync(file, "r");
  try {
    const header = Buffer.alloc(24);
    fs.readSync(handle, header, 0, 24, 0);
    if (header.toString("latin1", 12, 16) !== "IHDR")
      throw new Error(`${file} is not a PNG`);
    return header.readUInt32BE(16);
  } finally {
    fs.closeSync(handle);
  }
};

const index = JSON.parse(
  fs.readFileSync(path.join(folder, "index.json"), "utf8"),
);
const tooWide = [];
let checked = 0;
for (const entry of index) {
  const file = path.join(folder, entry.file);
  if (!fs.existsSync(file)) continue;
  checked += 1;
  const width = pngWidth(file);
  if (width > entry.width)
    tooWide.push({ file: entry.file, width, viewport: entry.width });
}

for (const { file, width, viewport } of tooWide)
  console.log(`too wide: ${file} ${width} px (window ${viewport})`);
console.log(
  `[widths] ${checked} pictures checked, ${tooWide.length} wider than their window`,
);
process.exit(tooWide.length > 0 || checked === 0 ? 1 : 0);
