import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Notice from "./index";

describe("Notice", () => {
  it("shows the tone, the title, the text and the actions", () => {
    render(
      <Notice tone="warning" role="alert" title="Archived patient" actions={<button type="button">Restore</button>}>
        Archived patients keep their medical history.
      </Notice>,
    );
    const notice = screen.getByRole("alert");
    expect(notice).toHaveClass("dn-notice", "dn-notice--warning");
    expect(notice).toHaveTextContent("Archived patient");
    expect(notice).toHaveTextContent("Archived patients keep their medical history.");
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });

  it("has no live role unless asked: a notice on the page from the start is not announced", () => {
    const { container } = render(<Notice title="Practices can be reactivated at any time." />);
    expect(container.firstElementChild).not.toHaveAttribute("role");
  });

  it("can be the bar under the navbar, named as a section", () => {
    render(
      <Notice as="section" variant="bar" aria-label="Email confirmation" title="Please confirm your email address." />,
    );
    expect(screen.getByRole("region", { name: "Email confirmation" })).toHaveClass("dn-notice--bar");
  });
});
