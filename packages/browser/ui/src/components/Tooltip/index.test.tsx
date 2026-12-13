import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Tooltip from "./index";
import IconButton from "../IconButton";

describe("Tooltip", () => {
  it("describes its trigger and keeps the trigger's own name", () => {
    render(
      <Tooltip label="Archive">
        <IconButton label="Archive patient" icon="archive" />
      </Tooltip>,
    );
    const button = screen.getByRole("button", { name: "Archive patient" });
    expect(button).toHaveAccessibleDescription("Archive");
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveClass("dn-tooltip", "dn-tooltip--top");
  });

  it("keeps a description the trigger already has", () => {
    render(
      <>
        <p id="other">Other</p>
        <Tooltip label="Archive" placement="bottom" open>
          <button type="button" aria-label="Archive" aria-describedby="other" />
        </Tooltip>
      </>,
    );
    expect(screen.getByRole("button", { name: "Archive" })).toHaveAccessibleDescription("Other Archive");
    expect(screen.getByRole("tooltip")).toHaveClass("is-open", "dn-tooltip--bottom");
  });
});
