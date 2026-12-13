import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Field, SelectField, SwitchField, TextField } from "./index";
import Checkbox from "../Checkbox";
import Textarea from "../Textarea";
import { renderInForm } from "../../../testing/renderInForm";

describe("Field", () => {
  it("ties the label, the help and the error to the control", () => {
    render(
      <Field
        id="city"
        label="City"
        required
        help="Where you live"
        error="City is required"
      >
        <TextField id="city" invalid aria-describedby="city-error" />
      </Field>,
    );
    const field = screen.getByRole("textbox", { name: "City" });
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("City is required");
    // An error replaces the help text.
    expect(screen.queryByText("Where you live")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("City is required");
  });

  it("puts every text field and select in its box", () => {
    render(
      <>
        <TextField aria-label="A" />
        <SelectField aria-label="B">
          <option>x</option>
        </SelectField>
      </>,
    );
    expect(screen.getByRole("textbox", { name: "A" })).toHaveClass("dn-input__control");
    expect(screen.getByRole("textbox", { name: "A" }).parentElement).toHaveClass("dn-input");
    expect(screen.getByRole("combobox", { name: "B" })).toHaveClass("dn-select__control");
    expect(screen.getByRole("combobox", { name: "B" }).parentElement).toHaveClass("dn-select");
  });

  it("announces a switch as a switch, with its state", async () => {
    const Harness = () => {
      return <SwitchField label="Show archived" defaultChecked={false} />;
    };
    render(<Harness />);
    const toggle = screen.getByRole("switch", { name: "Show archived" });
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
  });
});

describe("Textarea", () => {
  type Values = { notes: string };

  it("shows the validation message and flags the field invalid", async () => {
    const user = userEvent.setup();
    renderInForm<Values>((control) => (
      <Textarea
        name="notes"
        label="Notes"
        control={control}
        rules={{ required: "Notes are required" }}
      />
    ));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    const notes = screen.getByRole("textbox", { name: "Notes" });
    expect(notes).toHaveAttribute("aria-invalid", "true");
    expect(notes).toHaveAccessibleDescription("Notes are required");
  });
});

describe("Checkbox", () => {
  type Values = { listed: boolean };

  it("submits its state", async () => {
    const user = userEvent.setup();
    const { submitted } = renderInForm<Values>((control) => (
      <Checkbox name="listed" label="Listed" control={control} />
    ));
    await user.click(screen.getByRole("checkbox", { name: "Listed" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ listed: true });
  });
});
