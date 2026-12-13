import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Switch from "./index";

describe("Switch", () => {
  it("is a switch named by its words, and toggles", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Online booking" help="Patients can book online." onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole("switch", { name: /Online booking/ });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("follows the given state and still calls the old onChange", async () => {
    const onChange = vi.fn();
    render(<Switch label="Show archived" checked onChange={onChange} />);
    await userEvent.click(screen.getByRole("switch", { name: "Show archived" }));
    expect(onChange).toHaveBeenCalledWith({ target: { checked: false } });
    expect(screen.getByRole("switch", { name: "Show archived" })).toHaveAttribute("aria-checked", "true");
  });

  it("works with the keyboard and can be disabled", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Switch label="Show archived" />);
    await user.tab();
    await user.keyboard(" ");
    expect(screen.getByRole("switch")).toBeChecked();
    rerender(<Switch label="Show archived" disabled />);
    expect(screen.getByRole("switch")).toBeDisabled();
  });
});
