/**
 * The gallery harness: renders a gallery's elements to static HTML and
 * compares each with the matching instance of the component's preview in
 * `docs/design/previews/`. Used by `gallery.test.tsx` for the ui package and
 * importable by any browser package (`@nizar-repo/ui/src/gallery/harness`)
 * for the components that live there (Toast, AuthForm).
 */
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Control,
  DefaultValues,
  FieldErrors,
  FieldValues,
  FormProvider,
  useForm,
} from "react-hook-form";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  compareElements,
  findInstances,
  instanceTitle,
  parseHtml,
} from "./compare";
import type { Gallery } from "./types";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** The repository's root (this file is packages/browser/ui/src/gallery). */
export const REPO_ROOT = path.resolve(HERE, "../../../../..");
/** The approved markup of every component. */
export const PREVIEWS_DIR = path.join(REPO_ROOT, "docs/design/previews");
/** The stylesheet's entry file (for the static HTML pages). */
export const STYLESHEET = path.join(REPO_ROOT, "packages/browser/ui/src/styles/index.css");

/** The names of every preview (`Button`, `Card`, ...). */
export const previewNames = () =>
  fs
    .readdirSync(PREVIEWS_DIR)
    .filter((file) => file.endsWith(".html"))
    .map((file) => file.replace(/\.html$/, ""))
    .sort();

/** A preview, parsed. */
export const loadPreview = (name: string) =>
  parseHtml(fs.readFileSync(path.join(PREVIEWS_DIR, `${name}.html`), "utf8"));

/** One gallery element rendered to static HTML. */
export const renderItem = (item: ReactElement) => renderToStaticMarkup(item);

/** The roots of a gallery as a list. */
const roots = (gallery: Gallery) =>
  typeof gallery.root === "string" ? [gallery.root] : [...gallery.root];

/**
 * The differences between a preview's instance and what `item` renders. The
 * item may render wrappers (a form provider, a demo row): its first instance
 * of the root class is compared, and an item that renders none or several is
 * a difference.
 */
export const compareItem = (instance: Element, item: ReactElement, gallery: Gallery) => {
  const rendered = findInstances(parseHtml(renderItem(item)).body, gallery.root);
  if (rendered.length !== 1)
    return [`the item renders ${rendered.length} instances of ${roots(gallery).join(" or ")}, not 1`];
  return compareElements(instance, rendered[0]);
};

/**
 * Registers the gallery's tests: one that the item count is the preview's
 * instance count, then one per instance (an exception without `allow` is
 * skipped, with its reason in the title).
 */
export const describeGallery = (name: string, gallery: Gallery) => {
  const previewName = gallery.preview ?? name;
  describe(`${name} gallery (${previewName}.html, ${roots(gallery).join(", ")})`, () => {
    const instances = findInstances(loadPreview(previewName).body, gallery.root);

    it("has one item per instance of the preview", () => {
      expect(
        gallery.items.length,
        `${gallery.items.length} items for ${instances.length} instances`,
      ).toBe(instances.length);
    });

    instances.forEach((instance, index) => {
      const title = `#${index} ${instanceTitle(instance)}`;
      const exception = gallery.exceptions?.find((entry) => entry.index === index);
      if (exception && !exception.allow) {
        it.skip(`${title} (exception: ${exception.reason})`, () => {});
        return;
      }
      it(exception ? `${title} (exception: ${exception.reason})` : title, () => {
        const item = gallery.items[index];
        expect(item, "no item for this instance").toBeDefined();
        const differences = compareItem(instance, item, gallery).filter(
          (difference) =>
            !exception?.allow?.some((allowed) => difference.startsWith(allowed)),
        );
        expect(differences.slice(0, 8), differences.length > 8 ? `${differences.length} differences, first 8` : undefined).toEqual([]);
      });
    });
  });
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The static HTML page of a gallery: every item in a column, with the
 * system's stylesheet, in the light theme and again in the dark one.
 */
export const galleryPage = (name: string, gallery: Gallery, stylesheet = STYLESHEET) => {
  const href = `file:///${stylesheet.replace(/\\/g, "/").replace(/^\/+/, "")}`;
  const column = gallery.items
    .map(
      (item, index) =>
        `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:12px 0;border-bottom:1px solid var(--border)"><small style="color:var(--text-subtle)">#${index}</small>${renderItem(item)}</div>`,
    )
    .join("\n");
  const block = (theme: string) =>
    `<section data-theme="${theme}" style="background:var(--bg);color:var(--text);padding:24px 32px"><h2 style="margin:0 0 12px">${escapeHtml(name)} (${theme})</h2>\n${column}\n</section>`;
  return `<!doctype html>
<html lang="en" data-theme="light">
<head><meta charset="utf-8"><title>${escapeHtml(name)}: gallery</title>
<link rel="stylesheet" href="${href}"></head>
<body style="margin:0">
${block("light")}
${block("dark")}
</body>
</html>
`;
};

/** Writes `<dir>/<Name>.html` for each gallery, and an index page. */
export const writeGalleryPages = (dir: string, galleries: [string, Gallery][]) => {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, gallery] of galleries)
    fs.writeFileSync(path.join(dir, `${name}.html`), galleryPage(name, gallery));
  fs.writeFileSync(
    path.join(dir, "index.html"),
    `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>Galleries</title></head><body><ul>\n${galleries
      .map(([name]) => `<li><a href="${name}.html">${escapeHtml(name)}</a></li>`)
      .join("\n")}\n</ul></body></html>\n`,
  );
};

/**
 * A react-hook-form provider around a gallery item, so the form components
 * (Input, Select, ...) render with values and errors on the first render:
 *
 *   <GalleryForm defaultValues={{ email: "x" }} errors={{ email: { type: "x", message: "Enter a valid email address" } }}>
 *     {(control) => <Input name="email" control={control} label="Email address" />}
 *   </GalleryForm>
 */
export const GalleryForm = <T extends FieldValues = FieldValues>({
  defaultValues,
  errors,
  children,
}: {
  defaultValues?: DefaultValues<T>;
  errors?: FieldErrors<T>;
  children: (control: Control<T>) => ReactNode;
}) => {
  const form = useForm<T>({ defaultValues, errors });
  return <FormProvider {...form}>{children(form.control)}</FormProvider>;
};
