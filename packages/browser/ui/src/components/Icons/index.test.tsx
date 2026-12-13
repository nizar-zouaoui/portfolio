import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Icons from "./index";

describe("Icons", () => {
  it.each(Object.entries(Icons))("%s renders an svg hidden from screen readers", (_name, Icon) => {
    const { container } = render(<Icon />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("draws an icon of the set for an old name that has one, on the set's size scale", () => {
    const { container } = render(<Icons.User size="xl" className="mine" />);
    expect(container.querySelector("svg")).toHaveClass("dn-icon", "dn-icon--3xl", "mine");
  });

  it("maps the old default size (20px) to lg", () => {
    const { container } = render(<Icons.User />);
    expect(container.querySelector("svg")).toHaveClass("dn-icon", "dn-icon--lg");
  });

  it("turns the spinner", () => {
    const { container } = render(<Icons.LoadingSpinner />);
    expect(container.querySelector("svg")).toHaveClass("dn-icon--spin");
  });

  it("keeps the old drawing, with its size class, for an old name the set does not have", () => {
    const { container } = render(<Icons.Save size="xl" />);
    expect(container.querySelector("svg")).toHaveClass("w-8", "h-8");
    expect(container.querySelector("svg")).not.toHaveClass("dn-icon");
  });
});
