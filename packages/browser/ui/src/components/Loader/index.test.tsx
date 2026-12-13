import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Loader, { LoaderInline } from "./index";

describe("Loader", () => {
  it("is a status that says Loading, not a heading", () => {
    render(<Loader />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("takes another status word", () => {
    render(<Loader label="Signing out..." />);
    expect(screen.getByRole("status")).toHaveTextContent("Signing out...");
  });

  it("has an inline form with its words", () => {
    render(<LoaderInline>Loading the free times...</LoaderInline>);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the free times...");
  });
});
