import { renderToStaticMarkup } from "react-dom/server";

import { describe, expect, it } from "vitest";

import Icon, { ICON_NAMES } from "./index";

describe("Icon", () => {
  it("has the 44 icons of the set", () => {
    expect(ICON_NAMES).toHaveLength(44);
  });

  it("renders the set's svg markup: dn-icon, 24 grid, 1.5 stroke, hidden", () => {
    expect(renderToStaticMarkup(<Icon name="calendar" />)).toBe(
      '<svg class="dn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="3"></rect><path d="M3.5 10h17"></path><path d="M8 3v4"></path><path d="M16 3v4"></path></svg>',
    );
  });

  it("keeps the spinner's 2px stroke and turns it with spin", () => {
    const markup = renderToStaticMarkup(<Icon name="spinner" spin size="sm" />);
    expect(markup).toContain('class="dn-icon dn-icon--sm dn-icon--spin"');
    expect(markup).toContain('stroke-width="2"');
  });

  it("adds a size modifier except for md, the bold class and the caller's class", () => {
    expect(renderToStaticMarkup(<Icon name="x" size="md" />)).toContain('class="dn-icon"');
    expect(renderToStaticMarkup(<Icon name="check" bold className="dn-checkbox__mark" />)).toContain(
      'class="dn-icon dn-icon--bold dn-checkbox__mark"',
    );
  });

  it("can draw a heavier stroke by attribute (a tag's remove button)", () => {
    expect(renderToStaticMarkup(<Icon name="x" strokeWidth="2" />)).toContain('stroke-width="2"');
  });

  it.each(ICON_NAMES)("%s renders at least one shape", (name) => {
    expect(renderToStaticMarkup(<Icon name={name} />)).toMatch(/<(path|rect|circle) /);
  });
});
