import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Avatar, { AvatarRow, initials } from "./index";

describe("Avatar", () => {
  it("takes the first letters of the first two words, without the title", () => {
    expect(initials("Dr. Amira Ben Salah")).toBe("AB");
    expect(initials("leila trabelsi")).toBe("LT");
    expect(initials("Nadia")).toBe("N");
  });

  it("is decorative: the name is written beside it", () => {
    render(<AvatarRow name="Leila Trabelsi" meta="leila@example.test" />);
    expect(screen.getByText("LT")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Leila Trabelsi")).toBeInTheDocument();
  });

  it("has sizes and takes a class", () => {
    render(<Avatar name="Leila Trabelsi" size="lg" className="extra" />);
    expect(screen.getByText("LT")).toHaveClass("dn-avatar", "dn-avatar--lg", "extra");
  });
});
