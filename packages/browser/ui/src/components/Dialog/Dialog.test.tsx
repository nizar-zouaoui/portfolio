import { useRef, useState } from "react";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Dialog from ".";

const Opener = ({ busy = false, onClose = vi.fn() }: { busy?: boolean; onClose?: () => void }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <Dialog
          title="Edit appointment"
          busy={busy}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
          footer={<button type="button">Save appointment</button>}
        >
          <label htmlFor="d-note">Note</label>
          <input id="d-note" />
        </Dialog>
      )}
    </>
  );
};

describe("Dialog", () => {
  it("is a modal dialog named by its title, with the design's parts", async () => {
    const user = userEvent.setup();
    render(<Opener />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Edit appointment" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveClass("dn-dialog", "dn-dialog--md");
    expect(dialog.parentElement).toHaveClass("dn-dialog-scrim");
    expect(dialog.querySelector(".dn-dialog__body")).toContainElement(screen.getByLabelText("Note"));
    expect(dialog.querySelector(".dn-dialog__footer")).toHaveTextContent("Save appointment");
  });

  it("moves the focus in, keeps Tab inside and gives it back on Escape", async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole("button", { name: "Open" });
    await user.click(opener);
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText("Note")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Save appointment" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("starts on the element given as initialFocus", async () => {
    const Focused = () => {
      const ref = useRef<HTMLInputElement>(null);
      return (
        <Dialog title="Find a patient" onClose={vi.fn()} initialFocus={ref}>
          <button type="button">Other</button>
          <input aria-label="Search" ref={ref} />
        </Dialog>
      );
    };
    render(<Focused />);
    expect(screen.getByLabelText("Search")).toHaveFocus();
  });

  it("closes with its Close button", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Opener onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not close on Escape while busy", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Opener busy onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
