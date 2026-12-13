import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import ButtonLink from "./ButtonLink";
import Button, { buttonClasses } from "./index";

describe("Button", () => {
  it("renders an enabled button that reports clicks", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeEnabled();
    expect(button).toHaveClass("dn-button", "dn-button--primary");

    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("stays focusable and busy while loading, with its working words", () => {
    render(
      <Button loading loadingLabel="Saving...">
        Save
      </Button>
    );

    const button = screen.getByRole("button", { name: "Saving..." });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveClass("is-loading");
    expect(button.querySelector("svg")).toHaveClass("dn-icon--spin");
  });

  it("does not report clicks nor submit its form while loading", async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading onClick={onClick}>
          Save
        </Button>
      </form>
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("is disabled when disabled is set", () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("is disabled in the old disabled variant", () => {
    render(<Button variant="disabled">Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it.each([
    ["primary", "primary"],
    ["secondary", "secondary"],
    ["quiet", "quiet"],
    ["destructive", "destructive"],
    ["destructive-outline", "destructive-outline"],
    ["destructive-quiet", "destructive-quiet"],
    ["success", "primary"],
    ["warning", "primary"],
    ["error", "destructive"],
    ["error-outline", "destructive-outline"],
    ["outline", "secondary"],
    ["ghost", "quiet"],
  ] as const)("renders the %s variant as the design's %s", (variant, design) => {
    render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass(`dn-button--${design}`);
  });

  it.each([
    ["sm", "dn-button--sm"],
    ["lg", "dn-button--lg"],
    ["xl", "dn-button--lg"],
  ] as const)("renders size %s", (size, className) => {
    render(<Button size={size}>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass(className);
  });

  it("puts the words in a label next to an icon", () => {
    render(<Button icon="plus">Add patient</Button>);
    const button = screen.getByRole("button", { name: "Add patient" });
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(button.querySelector(".dn-button__label")).toHaveTextContent("Add patient");
  });

  it("shows the old left and right icons when idle", () => {
    render(
      <Button leftIcon={<i data-testid="left" />} rightIcon={<i data-testid="right" />}>
        Go
      </Button>
    );
    expect(screen.getByTestId("left")).toBeInTheDocument();
    expect(screen.getByTestId("right")).toBeInTheDocument();
  });

  it("replaces the icons by the spinner while loading", () => {
    render(
      <Button loading leftIcon={<i data-testid="left" />} rightIcon={<i data-testid="right" />}>
        Go
      </Button>
    );
    expect(screen.queryByTestId("left")).not.toBeInTheDocument();
    expect(screen.queryByTestId("right")).not.toBeInTheDocument();
  });

  it("submits the form it is in", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Send</Button>
      </form>
    );
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("adds a custom class", () => {
    render(<Button className="extra">Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveClass("extra");
  });

  it("gives its classes to other elements", () => {
    expect(buttonClasses({ variant: "outline", size: "lg", full: true })).toBe(
      "dn-button dn-button--secondary dn-button--lg dn-button--full"
    );
  });
});

describe("ButtonLink", () => {
  it("is one link with the button's classes", () => {
    render(
      <ButtonLink href="/doctors" icon="search">
        Find a dentist
      </ButtonLink>
    );
    const link = screen.getByRole("link", { name: "Find a dentist" });
    expect(link).toHaveAttribute("href", "/doctors");
    expect(link).toHaveClass("dn-button", "dn-button--primary");
  });

  it("has no destination when disabled", () => {
    render(
      <ButtonLink href="/doctors" disabled>
        Find a dentist
      </ButtonLink>
    );
    const link = screen.getByText("Find a dentist");
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
  });
});
