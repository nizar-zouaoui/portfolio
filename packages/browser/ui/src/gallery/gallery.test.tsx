/**
 * Conformance of the shared components to their approved markup: every
 * `<Name>.gallery.tsx` of this folder is compared with
 * `docs/design/previews/<Name>.html` (see harness.tsx and README.md).
 *
 * Static HTML of the galleries, to look at with the stylesheet:
 *   GALLERY_OUT=C:/some/folder pnpm --filter @nizar-repo/ui exec vitest run src/gallery/gallery.test.tsx
 * One gallery only: add `-t "Button gallery"`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

import { describeGallery, previewNames, writeGalleryPages } from "./harness";
import type { Gallery } from "./types";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/**
 * Previews whose gallery is not in this folder, or not yet written:
 * - in another package (their gallery sits next to their code);
 * - built by the later component parts (P81b, P81c), which remove each name
 *   from this list when they add its gallery;
 * - shells and page pieces built in the apps.
 * Any other preview without a gallery fails the test below.
 */
export const GALLERY_ELSEWHERE_OR_PENDING = new Set([
  // Other packages.
  "Toast",
  "AuthForm",
  // P81b, P81c and the apps.
  "Dialog",
  "ConfirmDialog",
  "EmptyState",
  "PageHeader",
  "DataTable",
  "TablePager",
  "PageMessage",
  "PickList",
  "DateTile",
  "PatientCard",
  "Brand",
  "ThemeSwitch",
  "NavBar",
  "AccountMenu",
  "UserMenu",
  "Sidebar",
  "TopBar",
  "Breadcrumb",
  "Footer",
  "PatientShell",
  "DashboardShell",
  "DoctorCard",
  "FeatureCard",
  "BookingCard",
  "SlotPicker",
  "AppointmentCard",
  "Calendar",
  "WorkingHours",
]);

const isGallery = (value: unknown): value is Gallery =>
  typeof value === "object" &&
  value !== null &&
  "root" in value &&
  "items" in value &&
  Array.isArray(value.items);

const files = fs
  .readdirSync(HERE)
  .filter((file) => file.endsWith(".gallery.tsx"))
  .sort();

const galleries: [string, Gallery][] = [];

// Collected in an async describe: the galleries are imported once, before the tests are listed.
describe("galleries", async () => {
  for (const file of files) {
    const loaded: unknown = await import(`./${file}`);
    const gallery =
      typeof loaded === "object" && loaded !== null && "gallery" in loaded
        ? loaded.gallery
        : undefined;
    if (!isGallery(gallery))
      throw new Error(`${file} must export \`gallery\` (a Gallery)`);
    galleries.push([file.replace(/\.gallery\.tsx$/, ""), gallery]);
  }

  for (const [name, gallery] of galleries) describeGallery(name, gallery);

  describe("gallery coverage", () => {
    const withGallery = new Set(galleries.map(([name]) => name));
    const missing = previewNames().filter((name) => !withGallery.has(name));

    it("lists the previews without a gallery in this package", () => {
      // Shown in the test output: what is still to do (elsewhere or pending).
      console.info(
        `Previews without a gallery here (${missing.length}): ${missing.join(", ") || "none"}`,
      );
    });

    it("has a gallery for every component that is not elsewhere or pending", () => {
      expect(
        missing.filter((name) => !GALLERY_ELSEWHERE_OR_PENDING.has(name)),
      ).toEqual([]);
    });

    it("keeps the pending list to previews that exist", () => {
      const names = new Set(previewNames());
      expect(
        [...GALLERY_ELSEWHERE_OR_PENDING].filter((name) => !names.has(name)),
      ).toEqual([]);
    });
  });
});

const out = process.env.GALLERY_OUT;
if (out) {
  afterAll(() => {
    writeGalleryPages(path.resolve(out), galleries);
    console.info(`Gallery pages written to ${path.resolve(out)}`);
  });
}
