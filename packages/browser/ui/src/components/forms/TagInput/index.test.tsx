import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import TagInput, { addTag } from "./index";
import { renderInForm } from "../../../testing/renderInForm";

type Values = { specialities: string[] };

const renderTags = (defaultValues: Values = { specialities: [] }) =>
  renderInForm<Values>(
    (control) => (
      <TagInput
        name="specialities"
        control={control}
        label="Specialities"
        suggestions={["Orthodontics", "Implants"]}
        rules={{ validate: (value: string | string[]) => value.length > 0 || "Add at least one speciality" }}
      />
    ),
    { defaultValues },
  );

describe("addTag", () => {
  it("trims, ignores empty text and duplicates whatever their case", () => {
    expect(addTag(["Implants"], "  Orthodontics ")).toEqual(["Implants", "Orthodontics"]);
    expect(addTag(["Implants"], "implants")).toEqual(["Implants"]);
    expect(addTag(["Implants"], "   ")).toEqual(["Implants"]);
  });
});

describe("TagInput", () => {
  it("adds what is typed with Enter or a comma, and submits the list", async () => {
    const user = userEvent.setup();
    const { submitted } = renderTags();
    const box = screen.getByRole("textbox", { name: "Specialities" });
    await user.type(box, "Endodontics{Enter}Periodontics,");
    expect(box).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(submitted).toHaveBeenCalledWith({ specialities: ["Endodontics", "Periodontics"] });
  });

  it("adds a suggestion in one click and stops offering it", async () => {
    const user = userEvent.setup();
    renderTags();
    await user.click(screen.getByRole("button", { name: "Implants" }));
    expect(screen.getByRole("button", { name: "Remove Implants" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Implants" })).not.toBeInTheDocument();
  });

  it("removes a tag with its button, or the last one with Backspace in an empty box", async () => {
    const user = userEvent.setup();
    renderTags({ specialities: ["General dentistry", "Orthodontics"] });
    await user.click(screen.getByRole("button", { name: "Remove General dentistry" }));
    expect(screen.queryByText("General dentistry")).not.toBeInTheDocument();
    await user.click(screen.getByRole("textbox", { name: "Specialities" }));
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("button", { name: "Remove Orthodontics" })).not.toBeInTheDocument();
  });

  it("shows the validation message under the field", async () => {
    const user = userEvent.setup();
    renderTags();
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Add at least one speciality");
    expect(screen.getByRole("textbox", { name: "Specialities" })).toHaveAccessibleDescription(
      "Add at least one speciality",
    );
  });
});
