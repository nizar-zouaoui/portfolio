import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import NewPasswordForm from "./index";

type User = ReturnType<typeof userEvent.setup>;

const setup = (onSubmit = vi.fn(), loading = false) => {
  const user = userEvent.setup();
  render(<NewPasswordForm onSubmit={onSubmit} loading={loading} />);
  return { user, onSubmit };
};

const fill = async (user: User, password: string, repeat: string) => {
  if (password) await user.type(screen.getByLabelText(/^New password/), password);
  if (repeat) await user.type(screen.getByLabelText(/^Repeat new password/), repeat);
};

const submit = (user: User) => user.click(screen.getByRole("button", { name: "Set new password" }));

describe("NewPasswordForm", () => {
  it("shows two labelled password fields that browsers fill as a new password", () => {
    setup();
    for (const label of [/^New password/, /^Repeat new password/]) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute("type", "password");
      expect(field).toHaveAttribute("autocomplete", "new-password");
    }
  });

  it("submits both values once they follow the rules and match", async () => {
    const { user, onSubmit } = setup();
    await fill(user, "Secret1!x", "Secret1!x");
    await submit(user);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toEqual({ password: "Secret1!x", verifyPassword: "Secret1!x" });
  });

  it.each([
    ["Sh1!", "Password must be at least 8 characters long"],
    ["secret1!x", "Password must contain at least one uppercase letter"],
    ["SECRET1!X", "Password must contain at least one lowercase letter"],
    ["Secret!!x", "Password must contain at least one number"],
    ["Secret12x", "Password must contain at least one special character"],
  ])("refuses %s with the sign-up form's message and sends nothing", async (password, message) => {
    const { user, onSubmit } = setup();
    await fill(user, password, password);
    await submit(user);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("refuses a repeat that does not match", async () => {
    const { user, onSubmit } = setup();
    await fill(user, "Secret1!x", "Secret1!y");
    await submit(user);
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for both fields", async () => {
    const { user, onSubmit } = setup();
    await submit(user);
    expect(await screen.findByText("Password is required")).toBeInTheDocument();
    expect(screen.getByText("Please confirm your password")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("marks the button busy while saving", () => {
    setup(vi.fn(), true);
    expect(screen.getByRole("button", { name: /Saving/ })).toHaveAttribute("aria-busy", "true");
  });
});
