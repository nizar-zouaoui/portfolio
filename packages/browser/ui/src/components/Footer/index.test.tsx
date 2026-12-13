import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Footer, { footerColumns } from "./index";

const columns = footerColumns({
  findDentist: "/search",
  myAppointments: "/appointments",
  signUpDentist: "/apply",
  dashboard: "/dashboard",
  aboutUs: "/about",
  signIn: "/login",
});

describe("Footer", () => {
  it("is a contentinfo with one navigation per column, named by its title", () => {
    render(<Footer columns={columns} bottom="© 2026 Dentini" />);
    const footer = screen.getByRole("contentinfo");
    const navs = within(footer).getAllByRole("navigation");
    expect(navs.map((nav) => nav.getAttribute("aria-labelledby") !== null)).toEqual(navs.map(() => true));
    expect(within(footer).getByRole("navigation", { name: "Dentini" })).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(within(footer).getByText("© 2026 Dentini")).toBeInTheDocument();
  });

  it("writes this year by default", () => {
    render(<Footer columns={columns} />);
    expect(screen.getByText(`© ${new Date().getFullYear()} Dentini`)).toBeInTheDocument();
  });
});
