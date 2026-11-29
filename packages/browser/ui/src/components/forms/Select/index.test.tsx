import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import Select from "./index";
import { renderInForm } from "../../../testing/renderInForm";

type Values = { status: string };

const options = [
  { value: "PAID", label: "Paid" },
  { value: "FREE", label: "Free" },
];

afterEach(() => vi.restoreAllMocks());

describe("Select", () => {
  it("is found by its label and lists the options", () => {
    renderInForm<Values>((control) => (
      <Select name="status" label="Payment" options={options} control={control} />
    ));
    const select = screen.getByRole("combobox", { name: "Payment" });
    expect(select).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Paid" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Free" })).toBeInTheDocument();
  });

  it("selects the default value", () => {
    renderInForm<Values>(
      (control) => (
        <Select name="status" label="Payment" options={options} control={control} />
      ),
      { defaultValues: { status: "FREE" } }
    );
    expect(screen.getByRole("combobox", { name: "Payment" })).toHaveValue("FREE");
  });

  it("submits the chosen option", async () => {
    const user = userEvent.setup();
    const { submitted } = renderInForm<Values>((control) => (
      <Select name="status" label="Payment" options={options} control={control} />
    ));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Payment" }),
      "Paid"
    );
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ status: "PAID" });
  });

  it("shows the placeholder while nothing is chosen", () => {
    renderInForm<Values>((control) => (
      <Select
        name="status"
        label="Payment"
        placeholder="Choose one"
        options={options}
        control={control}
      />
    ));
    expect(screen.getByRole("combobox", { name: "Payment" })).toHaveDisplayValue(
      "Choose one"
    );
  });

  it("shows the validation message when a required value is missing", async () => {
    renderInForm<Values>((control) => (
      <Select
        name="status"
        label="Payment"
        placeholder="Choose one"
        options={options}
        control={control}
        rules={{ required: "Payment is required" }}
      />
    ));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Payment is required"
    );
    expect(screen.getByRole("combobox", { name: "Payment" })).toBeInvalid();
  });

  it("does not warn about an uncontrolled input becoming controlled", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    renderInForm<Values>((control) => (
      <Select name="status" label="Payment" options={options} control={control} />
    ));
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Payment" }),
      "Free"
    );
    expect(error).not.toHaveBeenCalled();
  });
});
