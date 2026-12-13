import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import SegmentedControl from "./index";

describe("SegmentedControl", () => {
  it("is a named group of pressed buttons and reports the choice", async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="View"
        value="week"
        onChange={onChange}
        options={[
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
        ]}
      />,
    );
    expect(screen.getByRole("group", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Day" }));
    expect(onChange).toHaveBeenCalledWith("day");
  });
});
