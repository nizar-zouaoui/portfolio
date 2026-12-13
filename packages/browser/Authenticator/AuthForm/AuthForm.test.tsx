import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import AuthForm from ".";
import LoginForm from "../LoginForm";
import NewPasswordForm from "../NewPasswordForm";
import SignUpForm from "../SignUpForm";

describe("AuthForm cards", () => {
  it("names the sign-in form by its title and shows the line under it", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} description="Sign in to see your appointments." />);
    const form = screen.getByRole("form", { name: "Welcome back" });
    expect(form).toHaveClass("dn-form", "dn-auth");
    expect(screen.getByText("Sign in to see your appointments.")).toHaveClass("dn-form__description");
  });

  it("shows the form's message line above the fields as an alert", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} error="The email address or password is not correct." />);
    const line = screen.getByRole("alert");
    expect(line).toHaveClass("dn-auth__error");
    expect(line).toHaveTextContent("The email address or password is not correct.");
  });

  it("marks fields from the caller without a sentence", () => {
    render(<LoginForm loading={false} onSubmit={vi.fn()} fieldErrors={{ email: true, password: true }} />);
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a caller's field error with a link, focuses the field, and drops it once edited", async () => {
    const user = userEvent.setup();
    const fieldErrors = {
      email: (
        <>
          This email address already has an account. <a href="/login">Sign in</a> or use another address.
        </>
      ),
    };
    render(<SignUpForm loading={false} onSubmit={vi.fn()} fieldErrors={fieldErrors} />);
    const email = screen.getByLabelText(/Email address/);
    await waitFor(() => expect(email).toHaveFocus());
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("This email address already has an account.");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    await user.type(email, "x");
    expect(screen.queryByText(/already has an account/)).not.toBeInTheDocument();
    expect(email).not.toHaveAttribute("aria-invalid");
  });

  it("shows the footer line and the tips", () => {
    render(
      <LoginForm
        loading={false}
        onSubmit={vi.fn()}
        footer={
          <>
            Don&apos;t have an account? <a href="/sign-up">Sign up here</a>
          </>
        }
        tips={{ title: "Sign-in tips:", items: ["Password is case-sensitive"] }}
      />,
    );
    expect(screen.getByRole("link", { name: "Sign up here" }).closest("p")).toHaveClass("dn-auth__footer");
    expect(screen.getByRole("note")).toHaveTextContent("Sign-in tips:Password is case-sensitive");
  });

  it("leaves the tips out with tips={null}", () => {
    render(<SignUpForm loading={false} onSubmit={vi.fn()} tips={null} />);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("draws the new-password card, or only its fields when bare", () => {
    const { unmount } = render(<NewPasswordForm onSubmit={vi.fn()} error="Password must be at least 8 characters long" />);
    expect(screen.getByRole("form", { name: "Choose a new password" })).toHaveClass("dn-auth");
    expect(screen.getByRole("alert")).toHaveTextContent("Password must be at least 8 characters long");
    unmount();
    render(<NewPasswordForm onSubmit={vi.fn()} bare />);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set new password" })).toBeInTheDocument();
  });
});

describe("AuthForm without a form or a header", () => {
  it("renders a section card (a choice, no submit) named by its title", () => {
    render(
      <AuthForm as="section" icon="users" title="Who are you?" footer="Already have an account?">
        <p>The choices</p>
      </AuthForm>,
    );
    const card = screen.getByRole("region", { name: "Who are you?" });
    expect(card.tagName).toBe("SECTION");
    expect(card).toHaveClass("dn-form", "dn-auth");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("leaves the header out without a title and is named by the page's heading", () => {
    render(
      <>
        <h1 id="page-title">Forgot your password?</h1>
        <AuthForm titleId="page-title" submit={<button type="submit">Send me a reset link</button>}>
          <input aria-label="Email address" />
        </AuthForm>
      </>,
    );
    const form = screen.getByRole("form", { name: "Forgot your password?" });
    expect(form.querySelector(".dn-form__header")).toBeNull();
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });
});
