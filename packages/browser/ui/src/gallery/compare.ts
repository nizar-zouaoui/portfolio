/**
 * The gallery's comparer: finds the instances of a component in a parsed
 * document and compares two instances as normalised trees. It uses only the
 * DOM, so it runs in the test environment (jsdom) of any browser package.
 *
 * Normalised tree of an element:
 * - its element name;
 * - its class list, sorted, without the previews' demo helpers (`dn-preview`,
 *   `dn-demo-*`, `demo-*`: they only lay out the previews);
 * - its other attributes, sorted by name. Ids are generated, so an `id` is
 *   kept only as "has an id", and every attribute that points at ids (`for`,
 *   `aria-labelledby`, `aria-describedby`, `aria-controls`, ...) is replaced
 *   by the place of the element it points at inside the instance (or `?` when
 *   that element is not in the instance). Boolean attributes compare as
 *   present. An empty `value` on an input is the same as no value;
 * - its text, with runs of white space collapsed, white-space-only text left
 *   out and the space at the start and end of an element's content trimmed;
 * - comments are left out.
 */

export type NormalisedNode =
  | { kind: "text"; text: string }
  | {
      kind: "element";
      name: string;
      classes: string[];
      attributes: [string, string][];
      children: NormalisedNode[];
    };

/** Attributes whose value is one id or a list of ids. */
const ID_REFERENCES = new Set([
  "for",
  "list",
  "headers",
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
  "aria-labelledby",
  "aria-owns",
]);

const PREVIEW_ONLY_CLASS = /^(dn-preview$|dn-demo-|demo-)/;

const rootList = (root: string | readonly string[]) =>
  typeof root === "string" ? [root] : [...root];

/**
 * The instances of a component under `container`, in document order: every
 * element with one of the root classes that is not inside another instance.
 */
export const findInstances = (
  container: ParentNode,
  root: string | readonly string[],
): Element[] => {
  const selector = rootList(root)
    // Class names of the system are [a-z0-9_-]: no escaping needed.
    .map((name) => `.${name}`)
    .join(", ");
  const all = [...container.querySelectorAll(selector)];
  return all.filter(
    (element) => !all.some((other) => other !== element && other.contains(element)),
  );
};

/** "div.dn-field", "svg.dn-icon": how an element is named in a difference. */
const describe = (element: Element) => {
  const first = [...element.classList].find((name) => !PREVIEW_ONLY_CLASS.test(name));
  return first ? `${element.localName}.${first}` : element.localName;
};

/** The index path of every element of the instance, for the id references. */
const indexPaths = (instance: Element) => {
  const paths = new Map<Element, string>();
  const walk = (element: Element, path: string) => {
    paths.set(element, path);
    [...element.children].forEach((child, index) =>
      walk(child, path ? `${path}/${index}` : String(index)),
    );
  };
  walk(instance, "");
  return paths;
};

const collapse = (text: string) => text.replace(/\s+/g, " ");

/** Normalises an instance (see the file's comment). */
export const normalise = (instance: Element): NormalisedNode => {
  const paths = indexPaths(instance);
  const byId = new Map<string, Element>();
  for (const element of paths.keys()) {
    if (element.id && !byId.has(element.id)) byId.set(element.id, element);
  }
  const reference = (id: string) => {
    const target = byId.get(id);
    return target ? `@${paths.get(target) || "root"}` : "?";
  };

  const element = (node: Element): NormalisedNode => {
    const classes = [...node.classList]
      .filter((name) => !PREVIEW_ONLY_CLASS.test(name))
      .sort();
    const attributes: [string, string][] = [];
    for (const { name, value } of [...node.attributes]) {
      if (name === "class") continue;
      if (name === "value" && value === "" && node.localName === "input") continue;
      if (name === "id") attributes.push([name, "#"]);
      else if (ID_REFERENCES.has(name))
        attributes.push([
          name,
          value.trim().split(/\s+/).filter(Boolean).map(reference).join(" "),
        ]);
      else if (name === "style") attributes.push([name, value.replace(/\s+/g, "").replace(/;$/, "")]);
      else attributes.push([name, value]);
    }
    attributes.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

    // Text: adjacent text nodes merged, white space collapsed, empty ones out.
    const raw: NormalisedNode[] = [];
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const text = collapse(child.textContent ?? "");
        const last = raw[raw.length - 1];
        if (last && last.kind === "text") last.text += text;
        else raw.push({ kind: "text", text });
      } else if (child.nodeType === 1) {
        raw.push(element(child as Element));
      }
    }
    const children = raw
      .map((child, index): NormalisedNode => {
        if (child.kind !== "text") return child;
        let text = collapse(child.text);
        if (index === 0) text = text.trimStart();
        if (index === raw.length - 1) text = text.trimEnd();
        return { kind: "text", text };
      })
      .filter((child) => child.kind !== "text" || child.text.trim() !== "");

    return { kind: "element", name: node.localName, classes, attributes, children };
  };

  return element(instance);
};

const show = (node: NormalisedNode) =>
  node.kind === "text" ? `text "${node.text}"` : `<${node.name}>`;

/**
 * Compares two normalised trees and returns the differences, each a readable
 * line that starts with the path of the element (from the instance's root).
 */
export const diffNodes = (
  expected: NormalisedNode,
  actual: NormalisedNode,
  path: string,
  differences: string[] = [],
): string[] => {
  if (expected.kind === "text" || actual.kind === "text") {
    if (expected.kind !== actual.kind)
      differences.push(`${path}: expected ${show(expected)}, got ${show(actual)}`);
    else if (expected.kind === "text" && actual.kind === "text" && expected.text !== actual.text)
      differences.push(`${path}: text "${expected.text}" expected, got "${actual.text}"`);
    return differences;
  }
  if (expected.name !== actual.name) {
    differences.push(`${path}: element <${expected.name}> expected, got <${actual.name}>`);
    return differences;
  }
  const expectedClasses = expected.classes.join(" ");
  const actualClasses = actual.classes.join(" ");
  if (expectedClasses !== actualClasses)
    differences.push(`${path}: class "${expectedClasses}" expected, got "${actualClasses}"`);

  const expectedAttributes = new Map(expected.attributes);
  const actualAttributes = new Map(actual.attributes);
  for (const [name, value] of expectedAttributes) {
    if (!actualAttributes.has(name))
      differences.push(`${path}: attribute ${name}="${value}" missing`);
    else if (actualAttributes.get(name) !== value)
      differences.push(
        `${path}: attribute ${name}="${value}" expected, got "${actualAttributes.get(name)}"`,
      );
  }
  for (const [name, value] of actualAttributes) {
    if (!expectedAttributes.has(name))
      differences.push(`${path}: attribute ${name}="${value}" not in the preview`);
  }

  const count = Math.max(expected.children.length, actual.children.length);
  const seen = new Map<string, number>();
  for (let index = 0; index < count; index++) {
    const want = expected.children[index];
    const got = actual.children[index];
    const label =
      want?.kind === "element"
        ? want.name + (want.classes[0] ? `.${want.classes[0]}` : "")
        : got?.kind === "element"
          ? got.name + (got.classes[0] ? `.${got.classes[0]}` : "")
          : "#text";
    const nth = seen.get(label) ?? 0;
    seen.set(label, nth + 1);
    const childPath = `${path} > ${label}[${nth}]`;
    if (!want) differences.push(`${childPath}: ${show(got)} not in the preview`);
    else if (!got) differences.push(`${childPath}: ${show(want)} missing`);
    else diffNodes(want, got, childPath, differences);
  }
  return differences;
};

/** The differences between a preview's instance and a rendered one. */
export const compareElements = (expected: Element, actual: Element) =>
  diffNodes(normalise(expected), normalise(actual), describe(expected));

/** Parses an HTML string with the environment's DOM. */
export const parseHtml = (html: string) =>
  new DOMParser().parseFromString(html, "text/html");

/** A short name for an instance in a test title: its root and its text. */
export const instanceTitle = (instance: Element) => {
  const text = collapse(instance.textContent ?? "").trim();
  const label = instance.getAttribute("aria-label");
  const words = (text || label || "").slice(0, 48);
  return `${describe(instance)}${[...instance.classList]
    .filter((name) => name !== instance.classList[0] && !PREVIEW_ONLY_CLASS.test(name))
    .map((name) => `.${name}`)
    .join("")}${words ? ` "${words}"` : ""}`;
};
