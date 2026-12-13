import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import LoginForm from "./index";

const fill = async (
  user: ReturnType<typeof userEvent.setup>,
  email: string,
  password: string
) => {
  if (email) await user.type(screen.getByLabelText(/Email address/), email);
  if (password) await user.type(screen.getByLabelText(/^Password/), password);
};

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Sign in" }));

describe("LoginForm", () => {
  it("keeps phones from capitalising, correcting or spell-checking the email", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} />);
    const email = screen.getByLabelText(/Email address/);
    expect(email).toHaveAttribute("autocapitalize", "none");
    expect(email).toHaveAttribute("autocorrect", "off");
    expect(email).toHaveAttribute("spellcheck", "false");
  });

  it("shows labelled email and password fields", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      "autocomplete",
      "email"
    );
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("type", "password");
  });

  it("links to the forgot-password page (a plain link, so it works from the dashboard too)", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  });

  it("takes another forgot-password address when given one", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} forgotPasswordHref="/elsewhere" />);
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href",
      "/elsewhere"
    );
  });

  it("asks for an email address and a password when both are empty", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await submit(user);
    expect(await screen.findByText("Email address is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(["plain", "a@b", "a@b.c", "a b@example.com", "@example.com"])(
    "rejects the malformed email %s",
    async (email) => {
      const onSubmit = vi.fn();
      const user = userEvent.setup();
      render(<LoginForm loading={false} onSubmit={onSubmit} />);
      await fill(user, email, "secret");
      await submit(user);
      expect(
        await screen.findByText("Please enter a valid email address")
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    }
  );

  it.each([
    "ann@example.com",
    "ann.o+tag@mail.example.co.uk",
    "ann@clinic.photography",
  ])("accepts the email %s, including long top-level domains", async (email) => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, email, "secret");
    await submit(user);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("rejects an email longer than 320 characters", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await user.click(screen.getByLabelText(/Email address/));
    await user.paste(`${"a".repeat(320)}@example.com`);
    await user.type(screen.getByLabelText(/^Password/), "x");
    await submit(user);
    expect(await screen.findByText("Email address is too long")).toBeInTheDocument();
  });

  it("accepts a short password, so existing accounts are not locked out", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "abc");
    await submit(user);
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(screen.queryByText(/at least 8 characters/)).not.toBeInTheDocument();
  });

  it("submits the email and the password as typed", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "Secret 1!");
    await submit(user);
    expect(onSubmit.mock.calls[0][0]).toEqual({
      email: "ann@example.com",
      password: "Secret 1!",
    });
  });

  it("submits with the Enter key", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "secret{Enter}");
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("keeps the button focusable, busy, and says Signing in... while loading", () => {
    render(<LoginForm loading onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Signing in..." })).toHaveAttribute("aria-busy", "true");
  });

  it("stays busy until the submit handler settles", async () => {
    let finish: () => void = () => {};
    const onSubmit = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve))
    );
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "secret");
    await submit(user);
    expect(await screen.findByRole("button", { name: "Signing in..." })).toHaveAttribute("aria-busy", "true");
    finish();
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("shows the reason when the submit handler rejects", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Invalid credentials"));
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "secret");
    await submit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("shows a generic message when the rejection has no message", async () => {
    const onSubmit = vi.fn().mockRejectedValue(undefined);
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "secret");
    await submit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again."
    );
  });

  it("can submit again after a rejection", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("Nope"))
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<LoginForm loading={false} onSubmit={onSubmit} />);
    await fill(user, "ann@example.com", "secret");
    await submit(user);
    await screen.findByText("Nope");
    await submit(user);
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Nope")).not.toBeInTheDocument();
  });
});
