import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import RadioGroup from "./index";
import { renderInForm } from "../../../testing/renderInForm";

type Values = { status: string };

const options = [
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
];

const renderRadios = (defaultValues?: Partial<Values>, required = false) =>
  renderInForm<Values>(
    (control) => (
      <RadioGroup
        name="status"
        label="Payment status"
        options={options}
        control={control}
        rules={required ? { required: "Choose a status" } : undefined}
      />
    ),
    { defaultValues }
  );

describe("RadioGroup", () => {
  it("renders a group (fieldset) named by its legend", () => {
    renderRadios();
    expect(
      screen.getByRole("group", { name: "Payment status" })
    ).toBeInTheDocument();
  });

  it("renders one radio per option, found by its label", () => {
    renderRadios();
    expect(screen.getByRole("radio", { name: "Pending" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Paid" })).toBeInTheDocument();
  });

  it("gives all radios the same name so they form one group", () => {
    renderRadios();
    const names = screen.getAllByRole("radio").map((r) => r.getAttribute("name"));
    expect(new Set(names)).toEqual(new Set(["status"]));
  });

  it("checks the default value", () => {
    renderRadios({ status: "PAID" });
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Pending" })).not.toBeChecked();
  });

  it("checks only one radio at a time", async () => {
    const user = userEvent.setup();
    renderRadios();
    await user.click(screen.getByRole("radio", { name: "Pending" }));
    await user.click(screen.getByRole("radio", { name: "Paid" }));
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Pending" })).not.toBeChecked();
  });

  it("submits the chosen value", async () => {
    const user = userEvent.setup();
    const { submitted } = renderRadios();
    await user.click(screen.getByRole("radio", { name: "Paid" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ status: "PAID" });
  });

  it("moves the choice with the arrow keys", async () => {
    const user = userEvent.setup();
    renderRadios({ status: "PENDING" });
    await user.tab();
    expect(screen.getByRole("radio", { name: "Pending" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
  });

  it("shows the validation message", async () => {
    renderRadios(undefined, true);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a status");
  });
});
