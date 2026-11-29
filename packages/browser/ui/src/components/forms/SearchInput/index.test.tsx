import { useState } from "react";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import SearchInput from "./index";

const Controlled = ({ onTerm }: { onTerm?: (term: string) => void }) => {
  const [term, setTerm] = useState("");
  return (
    <SearchInput
      searchTerm={term}
      setSearchTerm={(value) => {
        setTerm(value);
        onTerm?.(value);
      }}
    />
  );
};

describe("SearchInput", () => {
  it("is a search box with a default placeholder", () => {
    render(<SearchInput searchTerm="" setSearchTerm={() => {}} />);
    expect(screen.getByRole("searchbox", { name: "Search input" })).toHaveAttribute(
      "placeholder",
      "Search..."
    );
  });

  it("shows the given term", () => {
    render(<SearchInput searchTerm="ann" setSearchTerm={() => {}} />);
    expect(screen.getByRole("searchbox")).toHaveValue("ann");
  });

  it("reports what the user types", async () => {
    const setSearchTerm = vi.fn();
    render(<SearchInput searchTerm="" setSearchTerm={setSearchTerm} />);
    await userEvent.type(screen.getByRole("searchbox"), "a");
    expect(setSearchTerm).toHaveBeenCalledWith("a");
  });

  it("keeps the characters < > \" ' and & so names such as O'Brien can be searched", async () => {
    const onTerm = vi.fn();
    render(<Controlled onTerm={onTerm} />);
    await userEvent.type(screen.getByRole("searchbox"), "O'Brien & <A> \"B\"");
    expect(screen.getByRole("searchbox")).toHaveValue("O'Brien & <A> \"B\"");
  });

  it("limits the length", async () => {
    render(
      <SearchInput searchTerm="" setSearchTerm={() => {}} maxLength={3} />
    );
    expect(screen.getByRole("searchbox")).toHaveAttribute("maxlength", "3");
  });

  it("can be disabled and take another placeholder", () => {
    render(
      <SearchInput
        searchTerm=""
        setSearchTerm={() => {}}
        disabled
        placeholder="Find a patient"
      />
    );
    expect(screen.getByPlaceholderText("Find a patient")).toBeDisabled();
  });
});
