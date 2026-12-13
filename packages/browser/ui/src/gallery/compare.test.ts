import { describe, expect, it } from "vitest";

import { compareElements, findInstances, normalise, parseHtml } from "./compare";

const first = (html: string, root = "dn-x") => findInstances(parseHtml(html).body, root)[0];

describe("findInstances", () => {
  it("finds the roots in document order, not counting one nested in another", () => {
    const body = parseHtml(
      '<div class="dn-x" id="a"><span class="dn-x" id="b"></span></div><p class="dn-y" id="c"></p><i class="dn-x dn-z" id="d"></i>',
    ).body;
    expect(findInstances(body, "dn-x").map((element) => element.id)).toEqual(["a", "d"]);
    expect(findInstances(body, ["dn-y", "dn-x"]).map((element) => element.id)).toEqual(["a", "c", "d"]);
  });
});

describe("compareElements", () => {
  it("finds no difference between the same markup written differently", () => {
    const preview = first(`<button type="button" class="dn-x  is-hover" disabled>
      Save   patient
    </button>`);
    const rendered = first('<button disabled="" class="is-hover dn-x" type="button">Save patient</button>');
    expect(compareElements(preview, rendered)).toEqual([]);
  });

  it("compares generated ids by what they link", () => {
    const preview = first(
      '<div class="dn-x"><label for="f1">Name</label><input id="f1" aria-describedby="f1-h"><p id="f1-h">Help</p></div>',
    );
    const same = first(
      '<div class="dn-x"><label for="_r1_">Name</label><input id="_r1_" aria-describedby="_r1_-help"><p id="_r1_-help">Help</p></div>',
    );
    const wrong = first(
      '<div class="dn-x"><label for="_r1_-help">Name</label><input id="_r1_" aria-describedby="_r1_-help"><p id="_r1_-help">Help</p></div>',
    );
    expect(compareElements(preview, same)).toEqual([]);
    expect(compareElements(preview, wrong)).toEqual([
      'div.dn-x > label[0]: attribute for="@1" expected, got "@2"',
    ]);
  });

  it("reports classes, attributes, elements and text with their path", () => {
    const preview = first('<span class="dn-x dn-x--a" role="status"><b>One</b><i>Two</i></span>');
    const rendered = first('<span class="dn-x" title="t"><b>Uno</b><em>Two</em></span>');
    expect(compareElements(preview, rendered)).toEqual([
      'span.dn-x: class "dn-x dn-x--a" expected, got "dn-x"',
      'span.dn-x: attribute role="status" missing',
      'span.dn-x: attribute title="t" not in the preview',
      'span.dn-x > b[0] > #text[0]: text "One" expected, got "Uno"',
      "span.dn-x > i[0]: element <i> expected, got <em>",
    ]);
  });

  it("leaves out the previews' demo classes and an empty input value", () => {
    const preview = first('<div class="dn-x dn-demo-cell"><input><span class="demo-w70"></span></div>');
    const rendered = first('<div class="dn-x"><input value=""><span></span></div>');
    expect(compareElements(preview, rendered)).toEqual([]);
  });

  it("leaves out white space between elements (the previews' indentation) and keeps it inside text", () => {
    expect(normalise(first('<p class="dn-x">\n  <b>A</b>\n  <i>B</i> and <u>C</u>\n</p>'))).toMatchObject({
      children: [{ name: "b" }, { name: "i" }, { kind: "text", text: " and " }, { name: "u" }],
    });
  });
});
