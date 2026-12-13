// The page-level pieces of P81b: PageMessage, PageHeader, EmptyState,
// DateTile, PickList and TablePager.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import PageMessage from ".";
import TablePager from "../DataTable/Components/TableFooter";
import DateTile from "../DateTile";
import EmptyState from "../EmptyState";
import PageHeader from "../PageHeader";
import PickList, { PickListButton } from "../PickList";

describe("PageMessage", () => {
  it("is a section named by its h1, in its tone, with its actions", () => {
    render(
      <PageMessage
        tone="error"
        title="This link did not work"
        text="Ask for a new link."
        actions={<a href="/forgot-password">Ask for a new link</a>}
      />,
    );
    const section = screen.getByRole("region", { name: "This link did not work" });
    expect(section).toHaveClass("dn-message", "dn-message--error");
    expect(screen.getByRole("heading", { level: 1, name: "This link did not work" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for a new link" })).toBeInTheDocument();
  });

  it("keeps the old `action` prop", () => {
    render(<PageMessage title="Page not found" action={<a href="/">Go home</a>} />);
    expect(screen.getByRole("link", { name: "Go home" })).toBeInTheDocument();
  });
});

describe("PageHeader", () => {
  it("shows the title as the h1 and the count; `description` is the old name of `count`", () => {
    render(<PageHeader title="Patients" description="11 patients" actions={<button type="button">Add patient</button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Patients" })).toBeInTheDocument();
    expect(screen.getByText("11 patients")).toHaveClass("dn-page-header__count");
  });
});

describe("EmptyState", () => {
  it("says what is missing and offers one way on; live only when asked", () => {
    const { rerender } = render(<EmptyState action={<a href="/patients/add">Add patient</a>}>No patients yet.</EmptyState>);
    expect(screen.getByText("No patients yet.")).toHaveClass("dn-empty__text");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    rerender(<EmptyState live>Nothing matches &quot;Hamza&quot;.</EmptyState>);
    expect(screen.getByRole("status")).toHaveTextContent('Nothing matches "Hamza".');
  });
});

describe("DateTile", () => {
  it("draws the weekday, day and month, hidden from screen readers", () => {
    const { container } = render(<DateTile weekday="Tue" day="15" month="Dec" />);
    const tile = container.querySelector(".dn-date-tile");
    expect(tile).toHaveAttribute("aria-hidden", "true");
    expect(tile).toHaveTextContent("Tue15Dec");
  });

  it("reads the parts from a date in the practice's time zone", () => {
    const { container } = render(<DateTile date="2026-12-15T09:00:00.000Z" timeZone="Africa/Tunis" />);
    expect(container.querySelector(".dn-date-tile__day")).toHaveTextContent("15");
    expect(container.querySelector(".dn-date-tile__month")).toHaveTextContent("Dec");
  });
});

describe("PickList", () => {
  it("lists buttons with a name and a line, and says when it is empty", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(
      <PickList label="Patients">
        <PickListButton name="Leila Trabelsi" meta="Born 14 Mar 1988" onClick={onClick} />
      </PickList>,
    );
    expect(screen.getByRole("list", { name: "Patients" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Leila Trabelsi/ }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<PickList label="Patients" empty="No patient matches this search." />);
    expect(screen.getByRole("status")).toHaveTextContent("No patient matches this search.");
  });
});

describe("TablePager", () => {
  it("is a navigation with the page in words and the summary", async () => {
    const user = userEvent.setup();
    const handlePageChange = vi.fn();
    render(
      <TablePager
        page={2}
        currentPage={2}
        totalPages={5}
        hasPreviousPage
        hasNextPage
        handlePageChange={handlePageChange}
        summary="Showing 10 of 48 patients"
      />,
    );
    expect(screen.getByRole("navigation", { name: "Pages" })).toHaveClass("dn-table-pager");
    expect(screen.getByText("Page 2 of 5")).toBeInTheDocument();
    expect(screen.getByText("Showing 10 of 48 patients")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(handlePageChange).toHaveBeenCalledWith(3);
  });

  it("is a plain block with nav={false}, inside a page's own navigation", () => {
    render(
      <TablePager
        nav={false}
        page={1}
        currentPage={1}
        totalPages={2}
        hasPreviousPage={false}
        hasNextPage
        handlePageChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });
});
