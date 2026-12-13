import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import MultiSelect from "./index";
import { renderInForm } from "../../../testing/renderInForm";

type Values = { acts: string[] };

const options = [
  { value: "a1", label: "Scaling" },
  { value: "a2", label: "Filling" },
  { value: "a3", label: "Crown" },
];

const renderMulti = (
  extra: Partial<Parameters<typeof MultiSelect<Values>>[0]> = {},
  defaultValues?: Partial<Values>
) =>
  renderInForm<Values>(
    (control) => (
      <MultiSelect
        name="acts"
        label="Acts"
        options={options}
        control={control}
        {...extra}
      />
    ),
    { defaultValues }
  );

afterEach(() => vi.restoreAllMocks());

describe("MultiSelect", () => {
  it("is found by role and label", () => {
    renderMulti();
    expect(screen.getByRole("combobox", { name: "Acts" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  it("shows the placeholder when nothing is selected", () => {
    renderMulti({ placeholder: "Pick acts" });
    expect(screen.getByText("Pick acts")).toBeInTheDocument();
  });

  it("does not throw when the form value is undefined", () => {
    expect(() => renderMulti({ defaultValue: undefined })).not.toThrow();
  });

  it("opens a listbox of options when clicked", async () => {
    renderMulti();
    await userEvent.click(screen.getByRole("combobox", { name: "Acts" }));
    expect(screen.getByRole("listbox", { name: "Acts" })).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  it("labels the combobox with the label, then its own words", () => {
    renderMulti();
    const ids = screen
      .getByRole("combobox", { name: "Acts" })
      .getAttribute("aria-labelledby")
      ?.split(" ");
    expect(ids).toHaveLength(2);
    expect(document.getElementById(ids?.[0] ?? "")).toHaveTextContent("Acts");
  });

  it("shows the chosen values as tags with a remove button, in the order chosen", async () => {
    const user = userEvent.setup();
    const { submitted } = renderMulti({}, { acts: ["a3", "a1"] });
    expect(screen.getByText("Add more")).toBeInTheDocument();
    const removes = screen.getAllByRole("button", { name: /^Remove / });
    expect(removes.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Remove Crown",
      "Remove Scaling",
    ]);
    await user.click(screen.getByRole("button", { name: "Remove Crown" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ acts: ["a1"] });
  });

  it("points at the active option while the keyboard moves", async () => {
    const user = userEvent.setup();
    renderMulti();
    await user.tab();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("combobox", { name: "Acts" })).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Filling" }).id,
    );
  });

  it("selects and unselects options, reporting selection on each option", async () => {
    const user = userEvent.setup();
    renderMulti();
    await user.click(screen.getByRole("combobox", { name: "Acts" }));
    await user.click(screen.getByRole("option", { name: "Filling" }));
    expect(screen.getByRole("option", { name: "Filling" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await user.click(screen.getByRole("option", { name: "Filling" }));
    expect(screen.getByRole("option", { name: "Filling" })).toHaveAttribute(
      "aria-selected",
      "false"
    );
  });

  it("submits the selected values as an array", async () => {
    const user = userEvent.setup();
    const { submitted } = renderMulti();
    await user.click(screen.getByRole("combobox", { name: "Acts" }));
    await user.click(screen.getByRole("option", { name: "Scaling" }));
    await user.click(screen.getByRole("option", { name: "Crown" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ acts: ["a1", "a3"] });
  });

  it("shows the labels of the default selection", () => {
    renderMulti({}, { acts: ["a2"] });
    expect(screen.getByText("Filling")).toBeInTheDocument();
  });

  it("can be operated with the keyboard", async () => {
    const user = userEvent.setup();
    const { submitted } = renderMulti();
    await user.tab();
    expect(screen.getByRole("combobox", { name: "Acts" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ acts: ["a2"] });
  });

  it("closes when the user clicks elsewhere", async () => {
    const user = userEvent.setup();
    renderMulti();
    await user.click(screen.getByRole("combobox", { name: "Acts" }));
    await user.click(document.body);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("shows the validation message", async () => {
    renderMulti({
      rules: { validate: (v: string | string[]) => v.length > 0 || "Pick at least one" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Pick at least one"
    );
  });
});
