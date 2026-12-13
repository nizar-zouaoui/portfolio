import { useState } from "react";

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ConfirmOptions, ConfirmProvider, useConfirm } from "./index";
import Dialog from "../Dialog";

const ARCHIVE: ConfirmOptions = {
  title: "Archive this act?",
  message: 'Archive act "Scaling"? You can restore it later.',
  confirmLabel: "Archive",
  destructive: true,
};

/** A page with one button that asks `options` and writes the answer. */
const Page = ({ options }: { options: ConfirmOptions }) => {
  const confirm = useConfirm();
  const [answer, setAnswer] = useState("none");
  return (
    <>
      <button
        type="button"
        onClick={async () => setAnswer(String(await confirm(options)))}
      >
        Ask
      </button>
      <output>{answer}</output>
    </>
  );
};

const setup = (options: ConfirmOptions = ARCHIVE) => {
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Page options={options} />
    </ConfirmProvider>,
  );
  return { user, opener: screen.getByRole("button", { name: "Ask" }) };
};

describe("ConfirmDialog", () => {
  it("is an alert dialog named by its title and described by its message", async () => {
    const { user, opener } = setup();
    await user.click(opener);

    const dialog = screen.getByRole("alertdialog", {
      name: "Archive this act?",
    });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription(
      'Archive act "Scaling"? You can restore it later.',
    );
    expect(
      within(dialog).getByRole("heading", { name: "Archive this act?" }),
    ).toBeInTheDocument();
  });

  it("names the action on a red button, never OK, and starts on Cancel when destructive", async () => {
    const { user, opener } = setup();
    await user.click(opener);

    const dialog = within(screen.getByRole("alertdialog"));
    const action = dialog.getByRole("button", { name: "Archive" });
    expect(action.className).toContain("dn-button--destructive");
    expect(
      dialog.queryByRole("button", { name: "OK" }),
    ).not.toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("starts on the action, in the primary colour, when it is not destructive", async () => {
    const { user, opener } = setup({
      title: "Approve this application?",
      message: "This creates the practice.",
      confirmLabel: "Approve",
    });
    await user.click(opener);

    const action = screen.getByRole("button", { name: "Approve" });
    expect(action.className).toContain("dn-button--primary");
    expect(action).toHaveFocus();
  });

  it("answers true for the action and gives the focus back to the opener", async () => {
    const { user, opener } = setup();
    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(await screen.findByText("true")).toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("answers false for Cancel", async () => {
    const { user, opener } = setup();
    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("false")).toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("answers false for Escape", async () => {
    const { user, opener } = setup();
    await user.click(opener);
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(await screen.findByText("false")).toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("keeps Tab inside the dialog", async () => {
    const { user, opener } = setup();
    await user.click(opener);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const action = screen.getByRole("button", { name: "Archive" });

    await user.tab();
    expect(action).toHaveFocus();
    await user.tab();
    expect(cancel).toHaveFocus();
    await user.tab({ shift: true });
    expect(action).toHaveFocus();
  });

  it("keeps the message's line breaks", async () => {
    const { user, opener } = setup({
      ...ARCHIVE,
      message: "First paragraph.\n\nSecond paragraph.",
    });
    await user.click(opener);
    const description = screen.getByText(/First paragraph/);
    expect(description.textContent).toBe(
      "First paragraph.\n\nSecond paragraph.",
    );
    expect(description.className).toContain("whitespace-pre-line");
  });

  it("refuses to work outside a ConfirmProvider", () => {
    const Lost = () => {
      useConfirm();
      return null;
    };
    expect(() => render(<Lost />)).toThrow(/ConfirmProvider/);
  });
});

describe("Dialog", () => {
  it("closes with its Close button; a confirmation opened inside it takes Escape first", async () => {
    const Outer = () => {
      const [open, setOpen] = useState(true);
      const confirm = useConfirm();
      return open ? (
        <Dialog title="Link a patient" onClose={() => setOpen(false)}>
          <button type="button" onClick={() => void confirm(ARCHIVE)}>
            Link
          </button>
        </Dialog>
      ) : (
        <p>closed</p>
      );
    };
    const user = userEvent.setup();
    render(
      <ConfirmProvider>
        <Outer />
      </ConfirmProvider>,
    );

    expect(
      screen.getByRole("dialog", { name: "Link a patient" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Link" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Link a patient" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Link" })).toHaveFocus(),
    );

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByText("closed")).toBeInTheDocument();
  });
});
