import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Icons from "./index";

describe("Icons", () => {
  it.each(Object.entries(Icons))("%s renders an svg", (_name, Icon) => {
    const { container } = render(<Icon />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("applies the size class and a custom class", () => {
    const { container } = render(<Icons.User size="xl" className="mine" />);
    expect(container.querySelector("svg")).toHaveClass("w-8", "h-8", "mine");
  });

  it("defaults to the medium size", () => {
    const { container } = render(<Icons.User />);
    expect(container.querySelector("svg")).toHaveClass("w-5", "h-5");
  });
});
