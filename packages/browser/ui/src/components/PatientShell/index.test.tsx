import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PatientShell, { PatientShellPage } from "./index";
import { footerColumns } from "../Footer";
import { navBarLinks } from "../NavBar";

const links = navBarLinks({ home: "/", findDentist: "/search", aboutUs: "/about", signedIn: false });
const columns = footerColumns({
  findDentist: "/search",
  myAppointments: "/appointments",
  signUpDentist: "/apply",
  dashboard: "/dashboard",
  aboutUs: "/about",
  signIn: "/login",
});

describe("PatientShell", () => {
  it("frames the page: bar, warning bar, main at its width, footer", () => {
    render(
      <PatientShell
        form="desktop"
        navBar={{ links }}
        notice={<div role="alert">Please confirm your email address.</div>}
        footer={{ columns }}
        width="form"
      >
        <h1>Sign in</h1>
      </PatientShell>,
    );
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(main.firstElementChild).toHaveClass("dn-patient-shell__page--form");
    expect(within(main).getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("keeps the bar and footer while the page loads", () => {
    render(
      <PatientShell form="desktop" navBar={{ links }} footer={{ columns }} loading>
        <h1>My appointments</h1>
      </PatientShell>,
    );
    expect(within(screen.getByRole("main")).getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("heading", { name: "My appointments" })).toBeNull();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("puts no page column in main when bleed: the page renders its own", () => {
    render(
      <PatientShell form="desktop" navBar={{ links }} footer={{ columns }} width="bleed">
        <PatientShellPage width="reading">
          <h1>About us</h1>
        </PatientShellPage>
      </PatientShell>,
    );
    const main = screen.getByRole("main");
    expect(main.children).toHaveLength(1);
    expect(main.firstElementChild).toHaveClass("dn-patient-shell__page", "dn-patient-shell__page--reading");
  });

  it("shows the loader directly in main when bleed", () => {
    render(
      <PatientShell form="desktop" width="bleed" loading>
        <h1>Profile</h1>
      </PatientShell>,
    );
    expect(screen.getByRole("main").firstElementChild).toHaveAttribute("role", "status");
  });
});
