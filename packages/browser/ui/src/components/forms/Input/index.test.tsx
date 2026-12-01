import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import Input from "./index";
import { renderInForm } from "../../../testing/renderInForm";

type Values = { email: string; password: string; nested: { city: string } };

afterEach(() => vi.restoreAllMocks());

describe("Input", () => {
  it("is found by its visible label", () => {
    renderInForm<Values>((control) => (
      <Input name="email" label="Email" control={control} />
    ));
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "text");
  });

  it("passes step, min and max to a number field, and nothing to others", () => {
    renderInForm<Values>((control) => (
      <>
        <Input name="email" label="Minutes" type="number" step={5} min={5} max={480} control={control} />
        <Input name="password" label="Plain" control={control} />
      </>
    ));
    const minutes = screen.getByLabelText("Minutes");
    expect(minutes).toHaveAttribute("step", "5");
    expect(minutes).toHaveAttribute("min", "5");
    expect(minutes).toHaveAttribute("max", "480");
    expect(screen.getByLabelText("Plain")).not.toHaveAttribute("step");
  });

  it("shows the default value", () => {
    renderInForm<Values>(
      (control) => <Input name="email" label="Email" control={control} />,
      { defaultValues: { email: "a@b.co" } }
    );
    expect(screen.getByLabelText("Email")).toHaveValue("a@b.co");
  });

  it("submits what the user typed", async () => {
    const user = userEvent.setup();
    const { submitted } = renderInForm<Values>((control) => (
      <Input name="email" label="Email" control={control} />
    ));
    await user.type(screen.getByLabelText("Email"), "ann@example.com");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ email: "ann@example.com" });
  });

  it("calls onChange with the typed value", async () => {
    const onChange = vi.fn();
    renderInForm<Values>((control) => (
      <Input name="email" label="Email" control={control} onChange={onChange} />
    ));
    await userEvent.type(screen.getByLabelText("Email"), "ab");
    expect(onChange).toHaveBeenLastCalledWith("ab");
  });

  it("marks a required field without adding the asterisk to its name", () => {
    renderInForm<Values>((control) => (
      <Input
        name="email"
        label="Email"
        control={control}
        rules={{ required: "Email is required" }}
      />
    ));
    expect(screen.getByRole("textbox", { name: "Email" })).toBeRequired();
  });

  it("shows the validation message and flags the field invalid", async () => {
    const user = userEvent.setup();
    renderInForm<Values>((control) => (
      <Input
        name="email"
        label="Email"
        control={control}
        rules={{ required: "Email is required" }}
      />
    ));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email is required"
    );
    const field = screen.getByRole("textbox", { name: "Email" });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(
      "Email is required"
    );
  });

  it("does not submit while a rule fails", async () => {
    const { submitted } = renderInForm<Values>((control) => (
      <Input
        name="email"
        label="Email"
        control={control}
        rules={{ required: "Email is required" }}
      />
    ));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).not.toHaveBeenCalled();
  });

  it("shows the error of a nested field name", async () => {
    renderInForm<Values>((control) => (
      <Input
        name="nested.city"
        label="City"
        control={control}
        rules={{ required: "City is required" }}
      />
    ));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "City is required"
    );
  });

  it("shows help text until there is an error", async () => {
    renderInForm<Values>((control) => (
      <Input
        name="email"
        label="Email"
        control={control}
        helpText="We never share it"
        rules={{ required: "Email is required" }}
      />
    ));
    expect(screen.getByText("We never share it")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByRole("alert");
    expect(screen.queryByText("We never share it")).not.toBeInTheDocument();
  });

  it("can be disabled", () => {
    renderInForm<Values>((control) => (
      <Input name="email" label="Email" control={control} disabled />
    ));
    expect(screen.getByLabelText("Email")).toBeDisabled();
  });

  it("renders the placeholder", () => {
    renderInForm<Values>((control) => (
      <Input name="email" control={control} placeholder="you@example.com" />
    ));
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
  });

  it("does not warn about an uncontrolled input becoming controlled", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    renderInForm<Values>((control) => (
      <Input name="email" label="Email" control={control} />
    ));
    await userEvent.type(screen.getByLabelText("Email"), "a");
    expect(error).not.toHaveBeenCalled();
  });
});

describe("Input of type password", () => {
  const renderPassword = () =>
    renderInForm<Values>((control) => (
      <Input name="password" label="Password" control={control} type="password" />
    ));

  it("hides the characters by default", () => {
    renderPassword();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password"
    );
  });

  it("reveals and hides the password with the toggle button", async () => {
    const user = userEvent.setup();
    renderPassword();
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password"
    );
  });

  it("can reach the toggle button with the keyboard", async () => {
    const user = userEvent.setup();
    renderPassword();
    await user.tab();
    expect(screen.getByLabelText("Password")).toHaveFocus();
    await user.tab();
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});
