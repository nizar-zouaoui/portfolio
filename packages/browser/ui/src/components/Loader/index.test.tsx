import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Loader from "./index";

describe("Loader", () => {
  it("shows the word Loading", () => {
    render(<Loader />);
    expect(screen.getByRole("heading", { name: "Loading" })).toBeInTheDocument();
  });
});
