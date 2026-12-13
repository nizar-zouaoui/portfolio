import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import BookingCard, { type BookingCardProps } from "./index";

const times = ["09:00", "09:30", "10:00"].map((label) => ({
  value: `2026-12-15T${label}`,
  label,
  longLabel: `Tue 15 Dec 2026, ${label}`,
  taken: label === "09:30",
}));
const card = (props: Partial<BookingCardProps> = {}) =>
  render(
    <BookingCard
      doctor={{ name: "Dr. Amira Ben Salah", specialities: "General dentistry, Orthodontics" }}
      day="Tuesday 15 December"
      times={times}
      reason="Check-up and cleaning"
      {...props}
    />,
  );

describe("BookingCard", () => {
  it("is a region named for the dentist, with the day's times as a group", () => {
    card();
    expect(screen.getByRole("region", { name: "Book an appointment with Dr. Amira Ben Salah" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Free times on Tuesday 15 December" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "09:30" })).toBeDisabled();
    expect(screen.getByText("Pick a time to continue.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to book" })).toBeDisabled();
  });

  it("picks one time at a time, says it, and continues with it", async () => {
    const onContinue = vi.fn();
    card({ onContinue });
    await userEvent.click(screen.getByRole("button", { name: "09:00" }));
    await userEvent.click(screen.getByRole("button", { name: "10:00" }));
    expect(screen.getByRole("button", { name: "09:00" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "10:00" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("You picked Tue 15 Dec 2026, 10:00 for Check-up and cleaning.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue to book" }));
    expect(onContinue).toHaveBeenCalledWith("2026-12-15T10:00");
  });

  it("has a loading state and a day without free times", () => {
    const { unmount } = card({ loading: true });
    expect(screen.getByRole("status")).toHaveTextContent("Loading the free times...");
    expect(screen.getByRole("button", { name: "Continue to book" })).toBeDisabled();
    unmount();
    card({ times: [] });
    expect(screen.getByText("No free time this day. Pick another day, or call the practice.")).toBeInTheDocument();
  });

  it("signed out, offers Sign in to book and Create account", () => {
    card({ signedOut: { signInHref: "/login", signUpHref: "/register" }, defaultValue: "2026-12-15T09:00" });
    expect(screen.getByRole("link", { name: "Sign in to book" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/register");
  });
});
