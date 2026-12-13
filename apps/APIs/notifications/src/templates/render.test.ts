import { afterEach, describe, expect, it } from "vitest";

import { EmailTemplate, findTemplate, registerTemplate } from "./registry";
import { linkBuilder, renderContext, renderEmail } from "./render";
import { html } from "./safeText";

type Data = { name: string; code: string };

const template: EmailTemplate<Data> = {
  callers: ["auth"],
  name: "render-test",
  dataSchema: { name: { isString: true }, code: { isString: true } },
  texts: {
    en: {
      subject: ({ name }) => `Welcome, ${name}`,
      text: ({ name, code }, { link }) => `Hello ${name}. Code ${code}: ${link("/confirm", { query: { code } })}`,
      html: ({ name, code }, { link }) =>
        html`<p>Hello ${name}</p><a href="${link("/confirm", { query: { code } })}">Confirm</a>`,
    },
  },
};

const context = renderContext("https://clinic.example.test/");
const removers: (() => void)[] = [];
afterEach(() => removers.splice(0).forEach((remove) => remove()));

describe("renderEmail", () => {
  it("puts the template's texts into the shared layout with the product name", () => {
    const email = renderEmail(template, { name: "Amira", code: "123456" }, context);

    expect(email.subject).toBe("Welcome, Amira");
    expect(email.text).toBe(
      "Dentini\n\nHello Amira. Code 123456: https://clinic.example.test/confirm?code=123456\n\n-- \nDentini - https://clinic.example.test/\n"
    );
    expect(email.html).toContain("<title>Welcome, Amira</title>");
    expect(email.html).toContain(">Dentini</td>");
    expect(email.html).toContain('<a href="https://clinic.example.test/confirm?code=123456">Confirm</a>');
  });

  it("escapes data in the body, the title and links", () => {
    const email = renderEmail(template, { name: "<b>A</b>", code: `"><img src=x>` }, context);

    expect(email.html).not.toContain("<b>A</b>");
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("<title>Welcome, &lt;b&gt;A&lt;/b&gt;</title>");
    expect(email.html).toContain("code=%22%3E%3Cimg%20src%3Dx%3E");
  });

  it("makes the subject one line", () => {
    const email = renderEmail(template, { name: "A\r\nBcc: x@example.test", code: "1" }, context);

    expect(email.subject).toBe("Welcome, A Bcc: x@example.test");
  });

  it("cuts a long subject to 200 characters", () => {
    expect(renderEmail(template, { name: "x".repeat(500), code: "1" }, context).subject).toHaveLength(200);
  });

  it("has no image, script, style sheet or address outside the site", () => {
    const email = renderEmail(template, { name: "Amira", code: "1" }, context);

    expect(email.html).not.toMatch(/<img|<script|<link|<iframe|url\(/i);
    for (const [url] of email.html.matchAll(/https?:\/\/[^"<\s]+/g))
      expect(url.startsWith("https://clinic.example.test/")).toBe(true);
  });
});

describe("links", () => {
  const link = linkBuilder("https://clinic.example.test/app/");

  it("builds a link on the site, with the query percent-encoded", () => {
    expect(link("/reset", { query: { token: "a b&c" } })).toBe(
      "https://clinic.example.test/app/reset?token=a%20b%26c"
    );
  });

  it("puts a fragment after #, percent-encoded", () => {
    expect(link("/reset", { fragment: { token: "a b&c=#/?x", "a&b": "1" } })).toBe(
      "https://clinic.example.test/app/reset#token=a%20b%26c%3D%23%2F%3Fx&a%26b=1"
    );
  });

  it("combines a query and a fragment, and the fragment never leaks into the query", () => {
    const url = new URL(link("/confirm", { query: { lang: "en" }, fragment: { token: "secret" } }));

    expect(url.origin + url.pathname).toBe("https://clinic.example.test/app/confirm");
    expect(url.search).toBe("?lang=en");
    expect(url.hash).toBe("#token=secret");
  });

  it("leaves out an empty query and an empty fragment", () => {
    expect(link("/", { query: {}, fragment: {} })).toBe("https://clinic.example.test/app/");
  });

  it("keeps a fragment from ending the link or adding a host", () => {
    const url = new URL(link("/x", { fragment: { t: "\"><a href=//evil.example.test>" } }));

    expect(url.host).toBe("clinic.example.test");
    expect(url.hash).not.toMatch(/["<> ]/);
  });

  it.each([
    "reset",
    "//evil.example.test/x",
    "https://evil.example.test/",
    "/\\evil.example.test",
    "/../outside",
    "/a/../../outside",
    "/./x",
    "/x?token=1",
    "/x#token=1",
  ])("refuses the path %s", (path) => {
    expect(() => link(path)).toThrow("An email link is a path on the site");
  });
});

describe("registry", () => {
  it("finds a registered template until it is removed", () => {
    removers.push(registerTemplate({ ...template, name: "registry-test" }));

    expect(findTemplate("registry-test")?.name).toBe("registry-test");
    removers.splice(0).forEach((remove) => remove());
    expect(findTemplate("registry-test")).toBeUndefined();
  });

  it.each([
    ["none", undefined],
    ["an empty list", []],
    ["a service that does not exist", ["billing"]],
    ["a list that is not a list", "auth"],
  ])("refuses a template whose callers are %s", (_case, callers) => {
    // Reflect.apply takes untyped arguments: a template written in JavaScript can say anything.
    expect(() =>
      Reflect.apply(registerTemplate, undefined, [{ ...template, name: "registry-callers", callers }])
    ).toThrow("callers must name at least one known service");
    expect(findTemplate("registry-callers")).toBeUndefined();
  });

  it("refuses a second template with the same name", () => {
    removers.push(registerTemplate({ ...template, name: "registry-twice" }));

    expect(() => registerTemplate({ ...template, name: "registry-twice" })).toThrow("already registered");
  });

  it.each(["Upper", "with space", "1starts-with-digit", "", "x".repeat(65)])(
    "refuses the name %j",
    (name) => {
      expect(() => registerTemplate({ ...template, name })).toThrow("Invalid email template name");
    }
  );

  it("finds nothing for a name that is not text", () => {
    expect(findTemplate(undefined)).toBeUndefined();
    expect(findTemplate({ name: "x" })).toBeUndefined();
  });

  it("ships no production template in this step", () => {
    expect(findTemplate("render-test")).toBeUndefined();
  });
});
