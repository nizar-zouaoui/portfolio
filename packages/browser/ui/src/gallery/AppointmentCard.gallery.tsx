import type { Gallery } from "./types";
import AppointmentCard, { type AppointmentDetail, appointmentPrice } from "../components/AppointmentCard";
import { AppointmentStatusBadge, PaymentStatusBadge } from "../components/Badge";

const noop = () => {};
const doctor = { title: "Dr. Amira Ben Salah", practice: "Clinique Dentaire du Lac, Tunis" };
const checkUp = "Check-up and cleaning (30 minutes)";
const toPay = <PaymentStatusBadge status="PENDING" label="To pay at the practice" />;

const details = (time: string, reason: string, amount: string, payment: React.ReactNode, note?: string) => {
  const list: AppointmentDetail[] = [
    { key: "time", term: "Time", value: time },
    { key: "reason", term: "Reason", value: reason },
    { key: "price", term: "Price", value: appointmentPrice(amount, payment) },
  ];
  if (note) list.push({ key: "note", term: "Your note", value: note });
  return list;
};

const booked = (
  <AppointmentCard
    {...doctor}
    date={{ weekday: "Tue", day: 15, month: "Dec" }}
    status={<AppointmentStatusBadge status="BOOKED" viewer="patient" />}
    details={details("Tue 15 Dec 2026, 09:00", checkUp, "40 DT", toPay, "First visit, I have a sensitive tooth.")}
    note="You can cancel it online until Mon 14 Dec 2026, 09:00."
    onCancel={noop}
  />
);
const cancelled = (
  <AppointmentCard
    {...doctor}
    past
    date={{ weekday: "Thu", day: 10, month: "Dec" }}
    status={<AppointmentStatusBadge status="CANCELLED" cancelledBy="PRACTICE" viewer="patient" />}
    details={details("Thu 10 Dec 2026, 09:30", checkUp, "40 DT", toPay)}
  />
);

export const gallery: Gallery = {
  root: "dn-appt",
  items: [
    booked,
    <AppointmentCard
      {...doctor}
      past
      date={{ weekday: "Fri", day: 13, month: "Nov" }}
      status={<AppointmentStatusBadge status="COMPLETED" viewer="patient" />}
      details={details(
        "Fri 13 Nov 2026, 10:00",
        "Filling, teeth 26 and 27 (60 minutes)",
        "140 DT",
        <PaymentStatusBadge status="PAID" />,
        "Two fillings, upper left. Local anaesthetic, no complications.",
      )}
      note="From your record at this practice."
    />,
    cancelled,
    <AppointmentCard
      {...doctor}
      past
      date={{ weekday: "Tue", day: 10, month: "Nov" }}
      status={<AppointmentStatusBadge status="COMPLETED" viewer="patient" />}
      details={details(
        "Tue 10 Nov 2026, 11:00",
        checkUp,
        "0 DT",
        <PaymentStatusBadge status="FREE" />,
        "Control visit after the fillings.",
      )}
    />,
    // Phone.
    booked,
    cancelled,
    // Dark theme.
    booked,
    cancelled,
  ],
};
