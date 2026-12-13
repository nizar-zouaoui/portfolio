import { useFormContext } from "react-hook-form";

import { Input } from "@nizar-repo/ui";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import SignUpForm from "./index";

type User = ReturnType<typeof userEvent.setup>;

const VALID = {
  username: "ann_o",
  email: "ann@example.com",
  password: "Secret1!",
  verifyPassword: "Secret1!",
};

const fill = async (user: User, values: Partial<typeof VALID>) => {
  const fields: [keyof typeof VALID, RegExp][] = [
    ["username", /Username/],
    ["email", /Email address/],
    ["password", /^Password/],
    ["verifyPassword", /Confirm password/],
  ];
  for (const [key, label] of fields) {
    const value = values[key];
    if (value) await user.type(screen.getByLabelText(label), value);
  }
};

const submit = (user: User) =>
  user.click(screen.getByRole("button", { name: "Create account" }));

const setup = (onSubmit = vi.fn(), loading = false) => {
  const user = userEvent.setup();
  render(<SignUpForm loading={loading} onSubmit={onSubmit} />);
  return { user, onSubmit };
};

describe("SignUpForm", () => {
  it("keeps phones from capitalising, correcting or spell-checking the email", () => {
    render(<SignUpForm loading={false} onSubmit={vi.fn()} />);
    const email = screen.getByLabelText(/Email address/);
    expect(email).toHaveAttribute("autocapitalize", "none");
    expect(email).toHaveAttribute("autocorrect", "off");
    expect(email).toHaveAttribute("spellcheck", "false");
  });

  it("shows a labelled field for each value", () => {
    setup();
    for (const label of [/Username/, /Email address/, /^Password/, /Confirm password/]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it("has no sign-in button, because the page links to the login page", () => {
    setup();
    expect(screen.queryByText("Sign in here")).not.toBeInTheDocument();
  });

  it("asks for every field when the form is empty", async () => {
    const { user, onSubmit } = setup();
    await submit(user);
    expect(await screen.findByText("Username is required")).toBeInTheDocument();
    expect(screen.getByText("Email address is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(screen.getByText("Please confirm your password")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the account without trimming or changing anything", async () => {
    const { user, onSubmit } = setup();
    await fill(user, VALID);
    await submit(user);
    expect(onSubmit.mock.calls[0][0]).toEqual(VALID);
  });

  it.each([
    ["ab", "Username must be at least 3 characters"],
    ["a".repeat(31), "Username must not exceed 30 characters"],
    ["ann o", "Username can only contain letters, numbers, underscores, and hyphens"],
  ])("rejects the username %s", async (username, message) => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, username });
    await submit(user);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a malformed email", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, email: "ann@example" });
    await submit(user);
    expect(
      await screen.findByText("Please enter a valid email address")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("accepts a top-level domain longer than four letters", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, email: "ann@clinic.photography" });
    await submit(user);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it.each([
    ["Short1!", "Password must be at least 8 characters long"],
    ["secret1!x", "Password must contain at least one uppercase letter"],
    ["SECRET1!X", "Password must contain at least one lowercase letter"],
    ["Secret!!x", "Password must contain at least one number"],
    ["Secret11x", "Password must contain at least one special character"],
  ])("rejects the password %s", async (password, message) => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, password, verifyPassword: password });
    await submit(user);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a confirmation that differs from the password", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, verifyPassword: "Secret1?" });
    await submit(user);
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("re-checks the confirmation when the password changes afterwards", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, verifyPassword: "Secret1?" });
    await submit(user);
    await screen.findByText("Passwords do not match");

    const password = screen.getByLabelText(/^Password/);
    await user.clear(password);
    await user.type(password, "Secret1?");
    expect(screen.queryByText("Passwords do not match")).not.toBeInTheDocument();

    await submit(user);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("flags a confirmation that stops matching when the password is edited", async () => {
    const { user } = setup();
    await fill(user, VALID);
    await user.type(screen.getByLabelText(/^Password/), "x");
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
  });

  it("does not complain about the confirmation before it is filled in", async () => {
    const { user } = setup();
    await fill(user, { password: "Secret1!" });
    expect(screen.queryByText("Please confirm your password")).not.toBeInTheDocument();
  });

  it("keeps the button focusable, busy, and says Creating account... while loading", () => {
    setup(vi.fn(), true);
    expect(
      screen.getByRole("button", { name: "Creating account..." })
    ).toHaveAttribute("aria-busy", "true");
  });

  it("shows the reason when the submit handler rejects", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Email already used"));
    const { user } = setup(onSubmit);
    await fill(user, VALID);
    await submit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Email already used");
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });

  it("stays busy until the submit handler settles", async () => {
    let finish: () => void = () => {};
    const onSubmit = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve))
    );
    const { user } = setup(onSubmit);
    await fill(user, VALID);
    await submit(user);
    expect(
      await screen.findByRole("button", { name: "Creating account..." })
    ).toHaveAttribute("aria-busy", "true");
    finish();
    expect(await screen.findByRole("button", { name: "Create account" })).toBeEnabled();
  });

  it("shows extra fields given as children and submits their values too", async () => {
    const Extra = () => {
      const { control } = useFormContext();
      return (
        <Input
          control={control}
          name="practiceName"
          label="Practice name"
          defaultValue=""
          rules={{ required: "Practice name is required" }}
        />
      );
    };
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <SignUpForm loading={false} onSubmit={onSubmit}>
        <Extra />
      </SignUpForm>
    );
    await fill(user, VALID);

    await submit(user);
    expect(await screen.findByText("Practice name is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Practice name/), "Smile Street");
    await submit(user);
    expect(onSubmit.mock.calls[0][0]).toEqual({ ...VALID, practiceName: "Smile Street" });
  });
});
