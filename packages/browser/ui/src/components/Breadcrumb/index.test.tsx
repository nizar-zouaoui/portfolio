import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Breadcrumb from "./index";
import { type LinkComponentProps,LinkProvider } from "../links";

describe("Breadcrumb", () => {
  it("is a Breadcrumb navigation: parents link or stay text, the last is the current page", () => {
    render(<Breadcrumb items={[{ label: "Clinic" }, { label: "Patients", href: "/patients" }, { label: "Leila Trabelsi" }]} />);
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Clinic" })).toBeNull();
    expect(screen.getByRole("link", { name: "Patients" })).toHaveAttribute("href", "/patients");
    expect(screen.getByText("Leila Trabelsi")).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("renders its links through the app's link component", () => {
    const RouterLink = ({ href, children, ...rest }: LinkComponentProps) => (
      <a data-router="yes" href={`/app${href}`} {...rest}>
        {children}
      </a>
    );
    render(
      <LinkProvider component={RouterLink}>
        <Breadcrumb items={[{ label: "Patients", href: "/patients" }, { label: "Leila Trabelsi" }]} />
      </LinkProvider>,
    );
    const link = screen.getByRole("link", { name: "Patients" });
    expect(link).toHaveAttribute("data-router", "yes");
    expect(link).toHaveAttribute("href", "/app/patients");
  });
});
