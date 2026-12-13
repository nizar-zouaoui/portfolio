import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Brand from "./index";

describe("Brand", () => {
  it("is the home link named Dentini, home", () => {
    render(<Brand href="/" tag="Dashboard" />);
    const link = screen.getByRole("link", { name: "Dentini, home" });
    expect(link).toHaveAttribute("href", "/");
    expect(link).toHaveTextContent("DentiniDashboard");
  });

  it("as the rail keeps the mark only", () => {
    render(<Brand href="/" size="rail" tag="Dashboard" />);
    expect(screen.getByRole("link", { name: "Dentini, home" })).toHaveTextContent("");
  });
});
