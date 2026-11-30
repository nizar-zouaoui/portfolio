import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AboutPage from "./about-us/page";
import HomePage, { metadata as homeMetadata } from "./page";

const section = (name: string) => screen.getByRole("region", { name });

describe("public pages", () => {
  it("the home page has a main heading and sets the page metadata", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(homeMetadata.title).toBe("Dentini");
  });

  it("the home page links to the login or sign-up pages", () => {
    render(<HomePage />);
    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs.some((href) => href === "/login" || href === "/sign-up")).toBe(
      true
    );
  });

  it("the hero leads each audience to its own section", () => {
    render(<HomePage />);
    expect(screen.getByRole("link", { name: "I am a patient" })).toHaveAttribute(
      "href",
      "#for-patients"
    );
    expect(screen.getByRole("link", { name: "I am a dentist" })).toHaveAttribute(
      "href",
      "#for-dentists"
    );
  });

  it("the patients' section explains the search, the profile and online booking, and leads to the doctor search", () => {
    render(<HomePage />);
    const patients = within(section("For patients"));
    expect(patients.getByRole("heading", { name: "Find a dentist near you" })).toBeInTheDocument();
    expect(patients.getByRole("heading", { name: "See the profile" })).toBeInTheDocument();
    expect(patients.getByRole("heading", { name: "Book online" })).toBeInTheDocument();
    expect(patients.getByText(/you are booked at once/)).toBeInTheDocument();
    expect(screen.queryByText(/not available yet|soon/i)).not.toBeInTheDocument();
    expect(patients.getByRole("link", { name: "Find a dentist" })).toHaveAttribute(
      "href",
      "/doctors"
    );
  });

  it("the dentists' section names patients, acts, appointments, payments and being found, and leads to sign-up", () => {
    render(<HomePage />);
    const dentists = within(section("For dentists"));
    for (const title of ["Patients", "Acts", "Appointments and payments", "Be found by patients"])
      expect(dentists.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(dentists.getByRole("link", { name: "Sign up as a dentist" })).toHaveAttribute(
      "href",
      "/sign-up"
    );
    expect(dentists.getByText(/An administrator reviews your application/)).toBeInTheDocument();
  });

  it("the home page has no booking control of its own (booking starts on a dentist's page)", () => {
    render(<HomePage />);
    expect(screen.queryByRole("link", { name: /^book/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /book/i })).not.toBeInTheDocument();
  });

  it("the home page makes no claims in numbers", () => {
    const { container } = render(<HomePage />);
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("the about page has a main heading", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});
