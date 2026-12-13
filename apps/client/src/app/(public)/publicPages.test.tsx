import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AboutPage, { metadata as aboutMetadata } from "./about-us/page";
import HomePage, { metadata as homeMetadata } from "./page";

// Who is looking: signed out unless a test says otherwise.
const session = vi.hoisted(() => ({
  signedIn: false,
  entry: "signed-out" as "unknown" | "signed-out" | "allowed" | "refused",
}));
vi.mock("hooks/useAuthStatus", () => ({ useAuthStatus: () => session.signedIn }));
vi.mock("hooks/useDashboardEntry", () => ({ default: () => session.entry }));

afterEach(() => {
  session.signedIn = false;
  session.entry = "signed-out";
});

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

  it("the hero leads a patient to the doctor search and a dentist to sign-up when signed out", () => {
    render(<HomePage />);
    expect(screen.getByRole("link", { name: "I am a patient" })).toHaveAttribute("href", "/doctors");
    expect(screen.getByRole("link", { name: "I am a dentist" })).toHaveAttribute("href", "/sign-up");
    const dentists = within(section("For dentists"));
    expect(dentists.getByRole("heading", { name: "Bring your practice to Dentini" })).toBeInTheDocument();
    expect(dentists.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(dentists.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/dashboard");
  });

  it("signed in as a patient, the dentists' way is the application", () => {
    session.signedIn = true;
    session.entry = "refused";
    render(<HomePage />);
    expect(screen.getByRole("link", { name: "I am a dentist" })).toHaveAttribute("href", "/application");
    const dentists = within(section("For dentists"));
    expect(dentists.getByText(/^Apply from your account/)).toBeInTheDocument();
    expect(dentists.getByRole("link", { name: "Apply as a dentist" })).toHaveAttribute("href", "/application");
    expect(dentists.queryByRole("link", { name: "Sign up as a dentist" })).not.toBeInTheDocument();
  });

  it("signed in as a dentist or an administrator, the dentists' way is the dashboard", () => {
    session.signedIn = true;
    session.entry = "allowed";
    render(<HomePage />);
    expect(screen.getByRole("link", { name: "I am a dentist" })).toHaveAttribute("href", "/dashboard");
    const dentists = within(section("For dentists"));
    expect(dentists.getByRole("heading", { name: "Your practice is on Dentini" })).toBeInTheDocument();
    expect(dentists.getByRole("link", { name: "Open the dashboard" })).toHaveAttribute("href", "/dashboard");
  });

  it("while the role is being asked, the dentists' card offers no button yet", () => {
    session.signedIn = true;
    session.entry = "unknown";
    render(<HomePage />);
    const dentists = within(section("For dentists"));
    expect(dentists.getByText(/^Apply from your account/)).toBeInTheDocument();
    expect(dentists.queryByRole("link", { name: /dentist|dashboard/ })).not.toBeInTheDocument();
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

  it("the home page makes no claims in numbers (the hero's picture is hidden from screen readers)", () => {
    const { container } = render(<HomePage />);
    const picture = container.querySelector('[aria-hidden="true"][inert]');
    expect(picture).toHaveTextContent("Dr. Amira Ben Salah");
    picture?.remove();
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("the about page speaks to patients first, then dentists, each with its way on", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1, name: "About Dentini" })).toBeInTheDocument();
    expect(aboutMetadata.title).toBe("About - Dentini");
    const patients = within(section("For patients"));
    expect(patients.getByRole("link", { name: "My appointments" })).toHaveAttribute("href", "/appointments");
    expect(patients.getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
    expect(patients.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/sign-up");
    const dentists = within(section("For dentists"));
    expect(dentists.getByRole("link", { name: "Sign up as a dentist" })).toHaveAttribute("href", "/sign-up");
    expect(dentists.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });
});
