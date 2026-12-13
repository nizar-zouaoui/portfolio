import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import SlotPicker, { type SlotDay, type SlotPickerProps } from "./index";

const day = (key: string, weekday: string, dayNumber: number, labels: string[], taken: string[] = [], today = false): SlotDay => ({
  key,
  weekday,
  dayNumber,
  label: `${weekday} ${dayNumber} Dec`,
  today,
  times: labels.map((label) => ({
    value: `${key}T${label}`,
    label,
    longLabel: `${weekday} ${dayNumber} Dec 2026, ${label}`,
    taken: taken.includes(label),
  })),
});
const week: SlotDay[] = [
  day("2026-12-15", "Tue", 15, ["09:00", "10:00"], [], true),
  day("2026-12-16", "Wed", 16, ["09:00", "09:30", "10:00"], ["09:30"]),
  day("2026-12-17", "Thu", 17, ["14:00"]),
  day("2026-12-19", "Sat", 19, ["09:00"], ["09:00"]),
  day("2026-12-20", "Sun", 20, []),
];
const hrefs = {
  continue: (value: string) => `/book?at=${value}`,
  signIn: (value: string) => `/login?next=${value}`,
  signUp: (value: string) => `/register?next=${value}`,
};
const picker = (props: Partial<SlotPickerProps> = {}) =>
  render(
    <SlotPicker
      days={week}
      range="Tue 15 Dec to Mon 21 Dec"
      timeZone="Africa/Tunis"
      reason="Check-up and cleaning"
      hrefs={hrefs}
      {...props}
    />,
  );
const days = () => within(screen.getByRole("group", { name: "Days with a free time" })).getAllByRole("button");
const summary = () => screen.getByText((_, element) => element?.classList.contains("dn-slots__summary") ?? false);

describe("SlotPicker", () => {
  it("shows only the days with a free time, one square button each, and no times yet", () => {
    picker();
    expect(days().map((button) => button.getAttribute("aria-label"))).toEqual([
      "Tue 15 Dec, today, 2 free times",
      "Wed 16 Dec, 2 free times",
      "Thu 17 Dec, 1 free time",
    ]);
    expect(screen.getByText("Pick a day to see its free times.")).toBeInTheDocument();
    expect(summary()).toHaveTextContent("Pick a day, then a time.");
    expect(screen.getByRole("button", { name: "Continue to book" })).toBeDisabled();
    expect(screen.getByText("Times are in the practice's time zone: Africa/Tunis.")).toBeInTheDocument();
  });

  it("shows a day's times once it is picked, taken ones struck and not choosable", async () => {
    picker();
    await userEvent.click(days()[1]);
    expect(days()[1]).toHaveAttribute("aria-pressed", "true");
    const panel = screen.getByRole("group", { name: /^Wed 16 Dec/ });
    expect(within(panel).getAllByRole("button").map((chip) => chip.textContent)).toEqual(["09:00", "09:30", "10:00"]);
    expect(within(panel).getByRole("button", { name: "09:30" })).toBeDisabled();
    expect(summary()).toHaveTextContent("Pick a time to continue.");
  });

  it("picks a time: the summary says it and Continue to book links to it", async () => {
    const onTimeChange = vi.fn();
    picker({ onTimeChange });
    await userEvent.click(days()[0]);
    await userEvent.click(screen.getByRole("button", { name: "10:00" }));
    expect(screen.getByRole("button", { name: "10:00" })).toHaveAttribute("aria-pressed", "true");
    expect(onTimeChange).toHaveBeenLastCalledWith("2026-12-15T10:00");
    expect(summary()).toHaveTextContent("You picked Tue 15 Dec 2026, 10:00 for Check-up and cleaning.");
    expect(screen.getByRole("link", { name: "Continue to book" })).toHaveAttribute("href", "/book?at=2026-12-15T10:00");
  });

  it("picking another day swaps the times and drops the picked time", async () => {
    const onTimeChange = vi.fn();
    picker({ onTimeChange });
    await userEvent.click(days()[0]);
    await userEvent.click(screen.getByRole("button", { name: "10:00" }));
    await userEvent.click(days()[2]);
    expect(onTimeChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole("button", { name: "10:00" })).toBeNull();
    expect(screen.getByRole("button", { name: "14:00" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Continue to book" })).toBeDisabled();
  });

  it("can open with a day and a time already set (and drops a time no longer free)", () => {
    const { unmount } = picker({ defaultTime: "2026-12-16T10:00" });
    expect(days()[1]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "10:00" })).toHaveAttribute("aria-pressed", "true");
    unmount();
    picker({ defaultDay: "2026-12-16", defaultTime: "2026-12-16T09:30" });
    expect(days()[1]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "09:30" })).toHaveAttribute("aria-pressed", "false");
    expect(summary()).toHaveTextContent("Pick a time to continue.");
  });

  it("signed out, offers Create an account and Sign in to book, both carrying the choice", async () => {
    picker({ signedOut: true, defaultTime: "2026-12-17T14:00" });
    expect(summary()).toHaveTextContent("Sign in or create an account to book this time. You come back to this choice afterwards.");
    expect(screen.getByRole("link", { name: "Sign in to book" })).toHaveAttribute("href", "/login?next=2026-12-17T14:00");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/register?next=2026-12-17T14:00");
  });

  it("moves between weeks; the first week cannot go back", async () => {
    const onNextWeek = vi.fn();
    picker({ canGoPrevious: false, onNextWeek });
    expect(screen.getByRole("button", { name: "Previous week" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(onNextWeek).toHaveBeenCalledTimes(1);
  });

  it("has a loading state, an empty week and a failure", () => {
    const { unmount } = picker({ status: "loading" });
    expect(screen.getByRole("status")).toHaveTextContent("Loading the free times...");
    expect(screen.queryByRole("group", { name: "Days with a free time" })).toBeNull();
    unmount();
    const second = picker({ days: [day("2026-12-15", "Tue", 15, ["09:00"], ["09:00"])] });
    expect(screen.getByText("No free time this week. Try the next week, or call the practice.")).toBeInTheDocument();
    second.unmount();
    picker({ status: "error", errorMessage: "Too many requests. Wait a moment and try again." });
    expect(screen.getByRole("alert")).toHaveTextContent("Too many requests. Wait a moment and try again.");
    expect(screen.queryByRole("button", { name: "Next week" })).toBeNull();
  });
});
