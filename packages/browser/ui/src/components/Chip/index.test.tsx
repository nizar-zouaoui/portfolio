import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Chip, { ChipGroup } from "./index";

describe("Chip", () => {
  it("is a toggle button that says whether it is chosen", async () => {
    const onClick = vi.fn();
    render(
      <ChipGroup label="Free times">
        <Chip selected onClick={onClick}>
          09:00
        </Chip>
        <Chip>09:30</Chip>
      </ChipGroup>,
    );
    expect(screen.getByRole("group", { name: "Free times" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "09:00" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "09:30" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "09:00" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
