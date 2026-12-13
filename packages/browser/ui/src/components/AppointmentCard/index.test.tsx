import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import AppointmentCard, { appointmentPrice } from "./index";
import { AppointmentStatusBadge, PaymentStatusBadge } from "../Badge";

const details = [
  { key: "time", term: "Time", value: "Tue 15 Dec 2026, 09:00" },
  { key: "price", term: "Price", value: appointmentPrice("40 DT", <PaymentStatusBadge status="PENDING" label="To pay at the practice" />) },
];

describe("AppointmentCard", () => {
  it("shows the dentist, the status and the details as a description list", () => {
    render(
      <AppointmentCard
        title="Dr. Amira Ben Salah"
        practice="Clinique Dentaire du Lac, Tunis"
        date={{ weekday: "Tue", day: 15, month: "Dec" }}
        status={<AppointmentStatusBadge status="BOOKED" viewer="patient" />}
        details={details}
      />,
    );
    expect(screen.getByRole("heading", { name: "Dr. Amira Ben Salah" })).toBeInTheDocument();
    expect(screen.getByText("Booked")).toBeInTheDocument();
    expect(screen.getByText("Time").tagName).toBe("DT");
    expect(screen.getByText("40 DT")).toHaveClass("dn-appt__amount");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says Your dentist when the dentist is not known, and mutes a past appointment", () => {
    render(<AppointmentCard past date={{ weekday: "Fri", day: 13, month: "Nov" }} status="Completed" details={[]} />);
    expect(screen.getByRole("heading", { name: "Your dentist" })).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveClass("dn-appt--past");
  });

  it("offers Cancel appointment, then shows Cancelling... while it runs", async () => {
    const onCancel = vi.fn();
    const props = {
      date: { weekday: "Tue", day: 15, month: "Dec" },
      status: "Booked",
      details,
      note: "You can cancel it online until Mon 14 Dec 2026, 09:00.",
      onCancel,
    };
    const { rerender } = render(<AppointmentCard {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel appointment" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    rerender(<AppointmentCard {...props} cancelling />);
    expect(screen.getByRole("button", { name: /Cancelling\.\.\./ })).toBeInTheDocument();
  });

  it("shows what it is given as children inside the card, under the foot line", () => {
    render(
      <AppointmentCard date={{ weekday: "Tue", day: 15, month: "Dec" }} status="Booked" details={details} note="Call the practice.">
        <p>It is too late to cancel online.</p>
      </AppointmentCard>,
    );
    expect(screen.getByRole("article")).toContainElement(screen.getByText("It is too late to cancel online."));
  });
});
