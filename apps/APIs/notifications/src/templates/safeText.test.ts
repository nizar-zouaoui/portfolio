import { describe, expect, it } from "vitest";

import { escapeHtml, hasControlCharacters, headerText, html, SafeHtml } from "./safeText";

describe("escapeHtml", () => {
  it("escapes the characters that end text or an attribute", () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&\`</a>`)).toBe(
      "&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&#96;&lt;/a&gt;"
    );
  });

  it("turns any value into text", () => {
    expect(escapeHtml(12)).toBe("12");
    expect(escapeHtml(true)).toBe("true");
  });
});

describe("html", () => {
  it("escapes every interpolated value", () => {
    const name = `<script>alert("x")</script>`;

    expect(html`<p title="${name}">${name}</p>`.toString()).toBe(
      "<p title=\"&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;\">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>"
    );
  });

  it("keeps HTML it built itself, and joins lists", () => {
    const items = ["<a>", "b"].map((item) => html`<li>${item}</li>`);

    expect(html`<ul>${items}</ul>`.toString()).toBe("<ul><li>&lt;a&gt;</li><li>b</li></ul>");
  });

  it("does not trust an object that only looks like SafeHtml", () => {
    const fake = { toString: () => "<b>" };

    expect(html`${fake}`.toString()).toBe("&lt;b&gt;");
    expect(html`${new SafeHtml("<b>")}`.toString()).toBe("<b>");
  });

  it("leaves out undefined, null and false", () => {
    expect(html`a${undefined}b${null}c${false}d`.toString()).toBe("abcd");
  });
});

describe("headerText", () => {
  it("turns CR, LF and every other control character into one space", () => {
    expect(headerText("Hello\r\nBcc: someone@example.test\u0000\u0007\u0085\u2028end", 200)).toBe(
      "Hello Bcc: someone@example.test end"
    );
  });

  it("collapses spaces and trims", () => {
    expect(headerText("  a \t  b  ", 200)).toBe("a b");
  });

  it("cuts to whole characters", () => {
    expect(headerText("ab😀cd", 3)).toBe("ab😀");
    expect(headerText("a".repeat(300), 200)).toHaveLength(200);
  });
});

describe("hasControlCharacters", () => {
  it.each([
    ["a\rb", true],
    ["a\nb", true],
    ["a\u007fb", true],
    ["a\u2029b", true],
    ["plain text", false],
  ])("%j: %s", (value, expected) => {
    expect(hasControlCharacters(value)).toBe(expected);
    // Repeatable (the pattern is global).
    expect(hasControlCharacters(value)).toBe(expected);
  });
});
