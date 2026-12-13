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

describe("SearchInput, as designed", () => {
  it("is a search landmark named by what it searches, with a clear button once something is typed", async () => {
    const user = userEvent.setup();
    const Harness = () => {
      const [term, setTerm] = useState("");
      return <SearchInput label="Search patients" value={term} onValueChange={setTerm} />;
    };
    render(<Harness />);
    expect(screen.getByRole("search")).toHaveClass("dn-search");
    const box = screen.getByRole("searchbox", { name: "Search patients" });
    expect(box).toHaveAttribute("placeholder", "Search patients");
    expect(box).not.toHaveAttribute("maxlength");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
    await user.type(box, "Leila");
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(box).toHaveValue("");
    expect(box).toHaveFocus();
  });
});
