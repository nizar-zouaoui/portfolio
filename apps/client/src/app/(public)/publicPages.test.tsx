import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AboutPage from "./about-us/page";
import HomePage, { metadata as homeMetadata } from "./page";

describe("public pages", () => {
  it("the home page has a main heading and sets the page metadata", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(homeMetadata.title).toBe("Dental Clinic");
  });

  it("the home page links to the login or sign-up pages", () => {
    render(<HomePage />);
    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs.some((href) => href === "/login" || href === "/sign-up")).toBe(
      true
    );
  });

  it("the about page has a main heading", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});
